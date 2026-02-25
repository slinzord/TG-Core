-- =============================================================================
-- VIEW: sandbox.tgcore_mesa_equity.vw_inadimplencia_estrutural_exec_v2
-- BASE:  vw_inadimplencia_installment + vw_carteira_mensal
-- BANCO: Databricks (Spark SQL)
--
-- MESMAS COLUNAS da versão anterior. Mudanças apenas em:
--
--   ranking_vertical  → ordenado por media_u12m_empreendimento_pond (U12M ponderada)
--                        não mais pela média histórica acumulada
--   ranking_gestor    → idem
--   tier_vertical     → Z-score da media_u12m_empreendimento_pond vs benchmark
--                        U12M MÓVEL da vertical (GROUP BY vertical, competencia).
--                        Para cada data de competência, o benchmark é a
--                        distribuição dos U12M ponderados de todos os
--                        empreendimentos da vertical naquele mesmo mês.
--                        Como cada U12M já é uma janela deslizante de 12 meses,
--                        o benchmark avança naturalmente mês a mês.
--
-- LÓGICA DO TIER:
--   benchmark_vertical calcula, por (vertical, competencia):
--     media_benchmark = AVG(media_u12m_empreendimento_pond) dos peers da vertical
--     std_benchmark   = STDDEV(media_u12m_empreendimento_pond) dos peers da vertical
--   Z = (media_u12m_empreendimento_pond - media_benchmark) / std_benchmark
--   TIER 1 (Z <= -1): inadimplência U12M significativamente abaixo dos peers → superior
--   TIER 2 (-1 < Z < 1): dentro do padrão da vertical naquele período
--   TIER 3 (Z >= 1): inadimplência U12M significativamente acima dos peers → crítico
--
-- FONTE DO BENCHMARK:
--   Usa ranking_base (1 linha por empreendimento + competência, sem duplicatas de cluster)
--   para evitar que empreendimentos com múltiplos clusters ponderem mais no benchmark.
-- =============================================================================

CREATE OR REPLACE VIEW sandbox.tgcore_mesa_equity.vw_inadimplencia_estrutural_exec_v2 AS

WITH base_inadimplencia AS (
  -- Agrega inadimplência mensal por empreendimento + competência.
  -- Exclui parcelas de Financiamento (que não representam inadimplência operacional).
  -- Usa snapshot_date = ADD_MONTHS(competencia, 1) para garantir snapshot fechado do mês.
  SELECT
    i.competencia,
    i.project_id,
    i.nome_empreendimento,
    i.gestor,
    i.tipologia AS vertical,
    i.cluster,
    i.snapshot_date,
    SUM(i.inadimplencia_mes) AS inadimplencia_mes
  FROM
    sandbox.tgcore_mesa_equity.vw_inadimplencia_installment i
  WHERE
    i.installment_type_description != 'Financiamento'
    AND i.nome_empreendimento IS NOT NULL
    AND i.snapshot_date = ADD_MONTHS(i.competencia, 1)
  GROUP BY
    ALL
),
base_carteira AS (
  -- Agrega boletado mensal por projeto + competência.
  -- boletado_mensal é o denominador de todos os índices de inadimplência ponderada.
  SELECT
    c.competencia,
    c.project_id,
    c.snapshot_date,
    SUM(c.vencido_mensal) AS boletado_mensal
  FROM
    sandbox.tgcore_mesa_equity.vw_carteira_mensal c
  WHERE
    c.snapshot_date = ADD_MONTHS(c.competencia, 1)
  GROUP BY
    c.competencia,
    c.project_id,
    c.snapshot_date
),
base AS (
  -- Join inadimplência + boletado para calcular pct_inadimplencia_mes por linha.
  -- LEFT JOIN para preservar empreendimentos sem boletado no período
  -- (pct_inadimplencia_mes ficará NULL via try_divide).
  SELECT
    i.competencia,
    i.project_id,
    i.nome_empreendimento,
    i.gestor,
    i.vertical,
    i.cluster,
    i.inadimplencia_mes,
    c.boletado_mensal,
    try_divide(i.inadimplencia_mes, c.boletado_mensal) AS pct_inadimplencia_mes,
    i.snapshot_date
  FROM
    base_inadimplencia i
      LEFT JOIN base_carteira c
        ON i.project_id = c.project_id
        AND i.competencia = c.competencia
        AND i.snapshot_date = c.snapshot_date
),
medias AS (
  SELECT
    competencia,
    project_id,
    nome_empreendimento,
    gestor,
    vertical,
    cluster,
    pct_inadimplencia_mes,
    inadimplencia_mes,
    boletado_mensal,
    snapshot_date,

    -- ── var_pct_mes ────────────────────────────────────────────────────────────
    -- Variação absoluta (em pp) da inadimplência mensal em relação ao mês anterior.
    -- Positivo = piorou. Negativo = melhorou. NULL no primeiro mês do empreendimento.
    pct_inadimplencia_mes
      - LAG(pct_inadimplencia_mes) OVER (
          PARTITION BY nome_empreendimento
          ORDER BY competencia
        ) AS var_pct_mes,

    -- ============================================================
    -- MÉDIAS HISTÓRICAS ACUMULATIVAS (janela cresce a cada mês)
    -- ============================================================

    -- ── media_hist_empreendimento ──────────────────────────────────────────────
    -- Média simples (aritmética) do pct_inadimplencia_mes acumulado desde o início.
    -- Trata cada mês igualmente, sem considerar o volume boletado.
    -- Uso: referência descritiva; prefira a versão ponderada para análises.
    AVG(pct_inadimplencia_mes) OVER (
        PARTITION BY nome_empreendimento
        ORDER BY competencia
        RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
      ) AS media_hist_empreendimento,

    -- ── media_hist_empreendimento_pond ────────────────────────────────────────
    -- Média ponderada pelo boletado: SUM(inadimplencia) / SUM(boletado) acumulado.
    -- Meses com maior volume boletado pesam mais. Métrica principal para comparação
    -- de empreendimentos de escalas diferentes.
    try_divide(
      SUM(inadimplencia_mes) OVER (
          PARTITION BY nome_empreendimento
          ORDER BY competencia
          RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        ),
      SUM(boletado_mensal) OVER (
          PARTITION BY nome_empreendimento
          ORDER BY competencia
          RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        )
    ) AS media_hist_empreendimento_pond,

    -- ── media_hist_vertical / media_hist_vertical_pond ────────────────────────
    -- Mesma lógica acima, mas agregada por vertical (tipologia).
    -- Entrega o benchmark histórico acumulado da vertical até aquele mês.
    -- Usado em desvio_vs_vertical e indice_performance no SELECT final.
    AVG(pct_inadimplencia_mes) OVER (
        PARTITION BY vertical
        ORDER BY competencia
        RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
      ) AS media_hist_vertical,
    try_divide(
      SUM(inadimplencia_mes) OVER (
          PARTITION BY vertical
          ORDER BY competencia
          RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        ),
      SUM(boletado_mensal) OVER (
          PARTITION BY vertical
          ORDER BY competencia
          RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        )
    ) AS media_hist_vertical_pond,

    -- ── media_hist_gestor / media_hist_gestor_pond ────────────────────────────
    -- Benchmark histórico acumulado por gestor.
    -- Permite identificar se o problema de inadimplência é do empreendimento
    -- ou padrão de gestão do gestor responsável.
    AVG(pct_inadimplencia_mes) OVER (
        PARTITION BY gestor
        ORDER BY competencia
        RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
      ) AS media_hist_gestor,
    try_divide(
      SUM(inadimplencia_mes) OVER (
          PARTITION BY gestor
          ORDER BY competencia
          RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        ),
      SUM(boletado_mensal) OVER (
          PARTITION BY gestor
          ORDER BY competencia
          RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        )
    ) AS media_hist_gestor_pond,

    -- ── media_hist_cluster / media_hist_cluster_pond ──────────────────────────
    -- Benchmark histórico acumulado por cluster geográfico/estratégico.
    -- Auxilia na detecção de padrões regionais de inadimplência.
    AVG(pct_inadimplencia_mes) OVER (
        PARTITION BY cluster
        ORDER BY competencia
        RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
      ) AS media_hist_cluster,
    try_divide(
      SUM(inadimplencia_mes) OVER (
          PARTITION BY cluster
          ORDER BY competencia
          RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        ),
      SUM(boletado_mensal) OVER (
          PARTITION BY cluster
          ORDER BY competencia
          RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        )
    ) AS media_hist_cluster_pond,

    -- ============================================================
    -- MÉDIAS U12M — janela deslizante dos últimos 12 meses
    -- Captura a performance recente; menos influenciada por eventos
    -- históricos distantes (ex.: inadimplência alta no lançamento).
    -- ============================================================

    -- ── media_u12m_empreendimento_pond ────────────────────────────────────────
    -- Média ponderada dos últimos 12 meses por empreendimento.
    -- Métrica central do ranking e tier desta view: reflete desempenho recente.
    AVG(pct_inadimplencia_mes) OVER (
        PARTITION BY nome_empreendimento
        ORDER BY competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      ) AS media_u12m_empreendimento,
    try_divide(
      SUM(inadimplencia_mes) OVER (
          PARTITION BY nome_empreendimento
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
        ),
      SUM(boletado_mensal) OVER (
          PARTITION BY nome_empreendimento
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
        )
    ) AS media_u12m_empreendimento_pond,

    -- ── media_u12m_vertical / media_u12m_vertical_pond ───────────────────────
    -- Benchmark U12M ponderado da vertical (janela deslizante).
    -- Disponível como coluna de referência no SELECT final.
    AVG(pct_inadimplencia_mes) OVER (
        PARTITION BY vertical
        ORDER BY competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      ) AS media_u12m_vertical,
    try_divide(
      SUM(inadimplencia_mes) OVER (
          PARTITION BY vertical
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
        ),
      SUM(boletado_mensal) OVER (
          PARTITION BY vertical
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
        )
    ) AS media_u12m_vertical_pond,

    -- ── media_u12m_gestor / media_u12m_gestor_pond ───────────────────────────
    -- Benchmark U12M ponderado por gestor (janela deslizante).
    AVG(pct_inadimplencia_mes) OVER (
        PARTITION BY gestor
        ORDER BY competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      ) AS media_u12m_gestor,
    try_divide(
      SUM(inadimplencia_mes) OVER (
          PARTITION BY gestor
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
        ),
      SUM(boletado_mensal) OVER (
          PARTITION BY gestor
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
        )
    ) AS media_u12m_gestor_pond,

    -- ── media_u12m_cluster / media_u12m_cluster_pond ─────────────────────────
    -- Benchmark U12M ponderado por cluster (janela deslizante).
    AVG(pct_inadimplencia_mes) OVER (
        PARTITION BY cluster
        ORDER BY competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      ) AS media_u12m_cluster,
    try_divide(
      SUM(inadimplencia_mes) OVER (
          PARTITION BY cluster
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
        ),
      SUM(boletado_mensal) OVER (
          PARTITION BY cluster
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
        )
    ) AS media_u12m_cluster_pond,

    -- ============================================================
    -- MÉDIAS U6M — janela deslizante dos últimos 6 meses
    -- Sinal mais sensível e rápido que o U12M.
    -- Comparar U6M vs U12M revela se a tendência está melhorando ou piorando.
    -- ============================================================

    -- ── media_u6m_empreendimento_pond ─────────────────────────────────────────
    -- Média ponderada dos últimos 6 meses por empreendimento.
    -- Usada na lógica de tendência (MELHORA/PIORA/ESTÁVEL).
    AVG(pct_inadimplencia_mes) OVER (
        PARTITION BY nome_empreendimento
        ORDER BY competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      ) AS media_u6m_empreendimento,
    try_divide(
      SUM(inadimplencia_mes) OVER (
          PARTITION BY nome_empreendimento
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
        ),
      SUM(boletado_mensal) OVER (
          PARTITION BY nome_empreendimento
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
        )
    ) AS media_u6m_empreendimento_pond,

    -- ── media_u6m_vertical / media_u6m_vertical_pond ─────────────────────────
    -- Benchmark U6M ponderado da vertical (janela deslizante).
    AVG(pct_inadimplencia_mes) OVER (
        PARTITION BY vertical
        ORDER BY competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      ) AS media_u6m_vertical,
    try_divide(
      SUM(inadimplencia_mes) OVER (
          PARTITION BY vertical
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
        ),
      SUM(boletado_mensal) OVER (
          PARTITION BY vertical
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
        )
    ) AS media_u6m_vertical_pond,

    -- ── media_u6m_gestor / media_u6m_gestor_pond ─────────────────────────────
    -- Benchmark U6M ponderado por gestor (janela deslizante).
    AVG(pct_inadimplencia_mes) OVER (
        PARTITION BY gestor
        ORDER BY competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      ) AS media_u6m_gestor,
    try_divide(
      SUM(inadimplencia_mes) OVER (
          PARTITION BY gestor
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
        ),
      SUM(boletado_mensal) OVER (
          PARTITION BY gestor
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
        )
    ) AS media_u6m_gestor_pond,

    -- ── media_u6m_cluster / media_u6m_cluster_pond ───────────────────────────
    -- Benchmark U6M ponderado por cluster (janela deslizante).
    AVG(pct_inadimplencia_mes) OVER (
        PARTITION BY cluster
        ORDER BY competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      ) AS media_u6m_cluster,
    try_divide(
      SUM(inadimplencia_mes) OVER (
          PARTITION BY cluster
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
        ),
      SUM(boletado_mensal) OVER (
          PARTITION BY cluster
          ORDER BY competencia
          RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
        )
    ) AS media_u6m_cluster_pond
  FROM
    base
),

ranking_base AS (
  -- Colapsa a dimensão cluster: agrega medias para 1 linha por
  -- (empreendimento, vertical, gestor, competencia).
  -- Necessário porque um empreendimento pode ter múltiplos clusters;
  -- sem essa etapa o benchmark seria distorcido por empreendimentos
  -- com mais clusters aparecendo mais vezes na distribuição.
  SELECT
    nome_empreendimento,
    vertical,
    gestor,
    competencia,
    SUM(inadimplencia_mes)              AS inadimplencia_mes,
    AVG(media_hist_empreendimento_pond) AS media_hist_empreendimento_pond,
    AVG(media_u12m_empreendimento_pond) AS media_u12m_empreendimento_pond,
    AVG(media_u6m_empreendimento_pond)  AS media_u6m_pond
  FROM
    medias
  GROUP BY
    nome_empreendimento,
    vertical,
    gestor,
    competencia
),

benchmark_vertical AS (
  -- Benchmark U12M MÓVEL por vertical e competência.
  -- Para cada mês (competencia), calcula a média e o desvio padrão da
  -- media_u12m_empreendimento_pond de todos os empreendimentos da vertical.
  -- "Móvel": a janela U12M de cada empreendimento avança mês a mês,
  -- portanto o benchmark aqui também avança naturalmente.
  -- Fonte: ranking_base (1 linha por empreendimento, sem duplicatas de cluster).
  SELECT
    vertical,
    competencia,
    AVG(media_u12m_empreendimento_pond)    AS media_benchmark,
    STDDEV(media_u12m_empreendimento_pond) AS std_benchmark
  FROM ranking_base
  GROUP BY vertical, competencia
),

ranking_pre AS (
  SELECT
    rb.*,

    -- ── ranking_vertical ──────────────────────────────────────────────────────
    -- Posição do empreendimento dentro da sua vertical naquele mês,
    -- ordenado por media_u12m_empreendimento_pond ASC (menor inadimplência = rank 1).
    -- Diferença vs versão anterior: usa U12M (performance recente dos últimos 12 meses)
    -- em vez da média histórica acumulada, evitando que projetos antigos com bom
    -- histórico inicial mantenham rank alto mesmo com performance recente ruim.
    RANK() OVER (
        PARTITION BY rb.vertical, rb.competencia
        ORDER BY rb.media_u12m_empreendimento_pond ASC
      ) AS ranking_vertical,

    -- ── ranking_gestor ────────────────────────────────────────────────────────
    -- Posição do empreendimento dentro do portfólio do seu gestor naquele mês,
    -- ordenado por media_u12m_empreendimento_pond ASC (menor inadimplência = rank 1).
    RANK() OVER (
        PARTITION BY rb.gestor, rb.competencia
        ORDER BY rb.media_u12m_empreendimento_pond ASC
      ) AS ranking_gestor,

    -- ── z_u12m_vertical (intermediário — não exposto no SELECT final) ─────────
    -- Z-score: quantos desvios padrão o U12M ponderado do empreendimento está
    -- acima ou abaixo da média dos peers da vertical naquele mês.
    -- Negativo = abaixo da média → menor inadimplência → melhor.
    -- Positivo = acima da média → maior inadimplência → pior.
    -- Denominador protegido por try_divide (retorna NULL se std = 0,
    -- situação que ocorre quando há apenas 1 empreendimento na vertical naquele mês).
    try_divide(
      rb.media_u12m_empreendimento_pond - bv.media_benchmark,
      bv.std_benchmark
    ) AS z_u12m_vertical,

       -- ── participacao_inadimplencia_gestor caios criou ───────────────────────────────────
    -- Fatia do empreendimento no total de inadimplência no portfólio do gestor naquele mês.
    -- Identifica quais empreendimentos concentram o risco dentro do portfolio.
    -- Ex.: 0.35 = este empreendimento responde por 35% da inadimplência da vertical.
    try_divide(
      rb.inadimplencia_mes,
      SUM(rb.inadimplencia_mes) OVER (PARTITION BY rb.gestor, rb.competencia)
    ) AS participacao_inadimplencia_gestor,

    -- ── participacao_inadimplencia_vertical ───────────────────────────────────
    -- Fatia do empreendimento no total de inadimplência da sua vertical naquele mês.
    -- Identifica quais empreendimentos concentram o risco dentro da vertical.
    -- Ex.: 0.35 = este empreendimento responde por 35% da inadimplência da vertical.
    try_divide(
      rb.inadimplencia_mes,
      SUM(rb.inadimplencia_mes) OVER (PARTITION BY rb.vertical, rb.competencia)
    ) AS participacao_inadimplencia_vertical,

    -- ── participacao_inadimplencia_total ──────────────────────────────────────
    -- Fatia do empreendimento no total de inadimplência de toda a carteira naquele mês,
    -- independente de vertical. Útil para priorização de ações de cobrança.
    try_divide(
      rb.inadimplencia_mes,
      SUM(rb.inadimplencia_mes) OVER (PARTITION BY rb.competencia)
    ) AS participacao_inadimplencia_total,

    -- ── tendencia ─────────────────────────────────────────────────────────────
    -- Compara U6M ponderado vs U12M ponderado do empreendimento (tolerância de 5%).
    -- MELHORA: U6M < 95% do U12M → inadimplência dos últimos 6 meses
    --          significativamente abaixo dos 12 meses → tendência de queda.
    -- PIORA:   U6M > 105% do U12M → inadimplência dos últimos 6 meses
    --          significativamente acima dos 12 meses → tendência de alta.
    -- ESTÁVEL: variação dentro da faixa de ±5% → comportamento estacionário.
    CASE
      WHEN rb.media_u6m_pond < rb.media_u12m_empreendimento_pond * 0.95 THEN 'MELHORA'
      WHEN rb.media_u6m_pond > rb.media_u12m_empreendimento_pond * 1.05 THEN 'PIORA'
      ELSE 'ESTÁVEL'
    END AS tendencia
  FROM
    ranking_base rb
      LEFT JOIN benchmark_vertical bv
        ON rb.vertical = bv.vertical
        AND rb.competencia = bv.competencia   -- JOIN inclui competencia: benchmark é móvel
),

rankings AS (
  SELECT
    *,
    -- ── tier_vertical ─────────────────────────────────────────────────────────
    -- Classificação baseada no Z-score U12M vs peers da vertical no mesmo mês.
    -- TIER 1 (Z <= -1): inadimplência U12M ≥ 1 desvio padrão ABAIXO da média
    --                   dos peers → desempenho superior dentro da vertical.
    -- TIER 2 (-1 < Z < 1): inadimplência dentro do intervalo esperado da vertical
    --                       → performance dentro do padrão.
    -- TIER 3 (Z >= 1): inadimplência U12M ≥ 1 desvio padrão ACIMA da média
    --                  dos peers → desempenho crítico; requer atenção.
    -- NULL: quando há apenas 1 empreendimento na vertical naquele mês
    --       (STDDEV = 0, try_divide retorna NULL → tier fica NULL).
    CASE
      WHEN z_u12m_vertical <= -1 THEN 'TIER 1 - Performance Superior'
      WHEN z_u12m_vertical >=  1 THEN 'TIER 3 - Performance Crítica'
      WHEN z_u12m_vertical IS NULL THEN NULL
      ELSE                             'TIER 2 - Dentro do Padrão'
    END AS tier_vertical
  FROM
    ranking_pre
)

SELECT
  m.competencia,
  m.nome_empreendimento,
  m.gestor,
  m.vertical,
  m.cluster,

  -- Taxa de inadimplência do mês: inadimplencia_mes / boletado_mensal.
  -- Base de todos os cálculos de médias desta view.
  m.pct_inadimplencia_mes,

  -- Variação em pp vs mês anterior (NULL no primeiro mês do empreendimento).
  m.var_pct_mes,

  -- Médias históricas acumulativas (janela cresce a cada mês desde o início)
  m.media_hist_empreendimento,       -- média simples acumulada do empreendimento
  m.media_hist_empreendimento_pond,  -- média ponderada acumulada do empreendimento
  m.media_hist_vertical,             -- média simples acumulada da vertical
  m.media_hist_vertical_pond,        -- média ponderada acumulada da vertical
  m.media_hist_gestor,               -- média simples acumulada do gestor
  m.media_hist_gestor_pond,          -- média ponderada acumulada do gestor
  m.media_hist_cluster,              -- média simples acumulada do cluster
  m.media_hist_cluster_pond,         -- média ponderada acumulada do cluster

  -- Médias U12M (janela deslizante dos últimos 12 meses)
  m.media_u12m_empreendimento,       -- média simples U12M do empreendimento
  m.media_u12m_empreendimento_pond,  -- média ponderada U12M do empreendimento (base do ranking/tier)
  m.media_u12m_vertical,             -- média simples U12M da vertical
  m.media_u12m_vertical_pond,        -- média ponderada U12M da vertical
  m.media_u12m_gestor,               -- média simples U12M do gestor
  m.media_u12m_gestor_pond,          -- média ponderada U12M do gestor
  m.media_u12m_cluster,              -- média simples U12M do cluster
  m.media_u12m_cluster_pond,         -- média ponderada U12M do cluster

  -- Médias U6M (janela deslizante dos últimos 6 meses)
  m.media_u6m_empreendimento,        -- média simples U6M do empreendimento
  m.media_u6m_empreendimento_pond,   -- média ponderada U6M do empreendimento
  m.media_u6m_vertical,              -- média simples U6M da vertical
  m.media_u6m_vertical_pond,         -- média ponderada U6M da vertical
  m.media_u6m_gestor,                -- média simples U6M do gestor
  m.media_u6m_gestor_pond,           -- média ponderada U6M do gestor
  m.media_u6m_cluster,               -- média simples U6M do cluster
  m.media_u6m_cluster_pond,          -- média ponderada U6M do cluster

  -- ── desvio_vs_vertical ────────────────────────────────────────────────────
  -- Diferença em pp entre a média histórica ponderada do empreendimento e a da
  -- sua vertical. Positivo = empreendimento pior que a vertical. Negativo = melhor.
  (m.media_hist_empreendimento_pond - m.media_hist_vertical_pond) AS desvio_vs_vertical,

  -- ── indice_performance ───────────────────────────────────────────────────
  -- Razão entre a inadimplência do mês e a média histórica ponderada da vertical.
  -- > 1.0 = pior que o benchmark histórico da vertical naquele mês.
  -- < 1.0 = melhor que o benchmark histórico da vertical naquele mês.
  try_divide(m.pct_inadimplencia_mes, m.media_hist_vertical_pond) AS indice_performance,

  -- ── ranking_vertical ─────────────────────────────────────────────────────
  -- Posição no ranking da vertical naquele mês (1 = menor inadimplência U12M = melhor).
  r.ranking_vertical,

  -- ── ranking_gestor ───────────────────────────────────────────────────────
  -- Posição no ranking do gestor naquele mês (1 = menor inadimplência U12M = melhor).
  r.ranking_gestor,

  -- ── tier_vertical ────────────────────────────────────────────────────────
  -- Classificação Z-score U12M vs peers da vertical no mesmo mês (benchmark móvel).
  -- TIER 1 = Z <= -1 (superior) | TIER 2 = dentro do padrão | TIER 3 = Z >= 1 (crítico).
  r.tier_vertical,

  -- ── tendencia ────────────────────────────────────────────────────────────
  -- MELHORA / ESTÁVEL / PIORA com base em U6M vs U12M ponderado (tolerância 3%).
  r.tendencia,

    -- ── participacao_inadimplencia_gestor ───────────────────────────────────
  -- Fatia deste empreendimento no total de inadimplência do portfólio do seu gestor naquele mês.
  r.participacao_inadimplencia_gestor,

  -- ── participacao_inadimplencia_vertical ──────────────────────────────────
  -- Fatia deste empreendimento no total da inadimplência da sua vertical naquele mês.
  r.participacao_inadimplencia_vertical,

  -- ── participacao_inadimplencia_total ─────────────────────────────────────
  -- Fatia deste empreendimento no total da inadimplência de toda a carteira naquele mês.
  r.participacao_inadimplencia_total,

  m.snapshot_date
FROM
  medias m
    LEFT JOIN rankings r
      ON m.nome_empreendimento = r.nome_empreendimento
      AND m.vertical = r.vertical
      AND m.gestor = r.gestor
      AND m.competencia = r.competencia
ORDER BY
  m.vertical,
  r.ranking_vertical,
  m.competencia
