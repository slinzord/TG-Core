-- =============================================================================
-- VIEW: sandbox.tgcore_mesa_equity.vw_inadimplencia_estrutural_exec
-- BASE:  vw_inadimplencia_installment + vw_carteira_mensal
-- BANCO: Databricks (Spark SQL)
--
-- OBJETIVO:
--   Rankings, tiers, tendências e médias históricas por empreendimento.
--   Inclui benchmarks por vertical (36M estrutural, U12M, U6M) e Z-scores
--   para classificação relativa sem viés de momento.
--
-- TIER ATUAL (tier_vertical):
--   Baseado em STDDEV da média histórica vs peers no mesmo mês/vertical.
--   Problema: se todos os peers estão ruins, um empreendimento ruim
--   pode aparecer como TIER 1 por ser "relativamente melhor".
--
-- TIER NOVO (tier_u12m_vertical):
--   Baseado em Z-score U12M vs benchmark estrutural da vertical.
--   Corrige o viés de momento — compara contra a distribuição real da vertical.
-- =============================================================================

CREATE OR REPLACE VIEW sandbox.tgcore_mesa_equity.vw_inadimplencia_estrutural_exec AS

WITH base_inadimplencia AS (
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
    -- Variação mês a mês
    pct_inadimplencia_mes
      - LAG(pct_inadimplencia_mes) OVER (
          PARTITION BY nome_empreendimento
          ORDER BY competencia
        ) AS var_pct_mes,
    -- ============================================================
    -- MÉDIAS HISTÓRICAS ACUMULATIVAS
    -- ============================================================
    AVG(pct_inadimplencia_mes) OVER (
        PARTITION BY nome_empreendimento
        ORDER BY competencia
        RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
      ) AS media_hist_empreendimento,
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
    -- MÉDIAS U12M
    -- ============================================================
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
    -- MÉDIAS U6M
    -- ============================================================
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
  -- Uma linha por empreendimento por competência para rankings e tier
  SELECT
    nome_empreendimento,
    vertical,
    gestor,
    competencia,
    SUM(inadimplencia_mes) AS inadimplencia_mes,
    AVG(media_hist_empreendimento_pond) AS media_hist_empreendimento_pond,
    AVG(media_u6m_empreendimento_pond) AS media_u6m_pond,
    AVG(media_u12m_empreendimento_pond) AS media_u12m_pond
  FROM
    medias
  GROUP BY
    nome_empreendimento,
    vertical,
    gestor,
    competencia
),
ranking_pre AS (
  SELECT
    *,
    RANK() OVER (
        PARTITION BY vertical, competencia
        ORDER BY media_hist_empreendimento_pond ASC
      ) AS ranking_vertical,
    RANK() OVER (
        PARTITION BY gestor, competencia
        ORDER BY media_hist_empreendimento_pond ASC
      ) AS ranking_gestor,
    -- Referências da vertical para tier (distribuição de empreendimentos no mesmo mês)
    AVG(media_hist_empreendimento_pond) OVER (PARTITION BY vertical, competencia) AS avg_vertical,
    STDDEV(media_hist_empreendimento_pond) OVER (
        PARTITION BY vertical, competencia
      ) AS std_vertical,
    -- Concentração de risco
    try_divide(
      inadimplencia_mes,
      SUM(inadimplencia_mes) OVER (PARTITION BY vertical, competencia)
    ) AS participacao_inadimplencia_vertical,
    try_divide(
      inadimplencia_mes,
      SUM(inadimplencia_mes) OVER (PARTITION BY competencia)
    ) AS participacao_inadimplencia_total,
    -- Tendência: u6m ponderado vs u12m ponderado (3% de tolerância)
    CASE
      WHEN media_u6m_pond < media_u12m_pond * 0.97 THEN 'MELHORA'
      WHEN media_u6m_pond > media_u12m_pond * 1.03 THEN 'PIORA'
      ELSE 'ESTÁVEL'
    END AS tendencia
  FROM
    ranking_base
),
rankings AS (
  SELECT
    *,
    -- Tier por distância da média da vertical (1 desvio padrão como limite)
    CASE
      WHEN media_hist_empreendimento_pond <= avg_vertical - std_vertical THEN 'TIER 1 - Destaque'
      WHEN media_hist_empreendimento_pond <= avg_vertical + std_vertical THEN 'TIER 2 - Estável'
      ELSE 'TIER 3 - Crítico'
    END AS tier_vertical
  FROM
    ranking_pre
),

-- ============================================================
-- NOVOS BENCHMARKS POR VERTICAL
-- ============================================================
benchmark_36m AS (
  -- Benchmark estrutural: todo o histórico disponível, SEM partição por competência.
  -- media_vertical_36m : média ponderada global da vertical
  --                      = SUM(inadimplencia_mes) / SUM(boletado_mensal) em todo o histórico
  -- std_vertical_36m   : STDDEV de media_hist_empreendimento_pond
  --                      (distribuição das médias acumuladas de cada empreendimento na vertical)
  SELECT
    vertical,
    try_divide(
      SUM(inadimplencia_mes),
      SUM(boletado_mensal)
    ) AS media_vertical_36m,
    STDDEV(media_hist_empreendimento_pond) AS std_vertical_36m
  FROM medias
  GROUP BY vertical
),
benchmark_u12m AS (
  -- Benchmark U12M: média e desvio padrão de media_u12m_empreendimento_pond
  -- particionado por vertical e competência
  SELECT
    vertical,
    competencia,
    AVG(media_u12m_empreendimento_pond)    AS media_vertical_u12m,
    STDDEV(media_u12m_empreendimento_pond) AS std_vertical_u12m
  FROM medias
  GROUP BY vertical, competencia
),
benchmark_u6m AS (
  -- Benchmark U6M: média e desvio padrão de media_u6m_empreendimento_pond
  -- particionado por vertical e competência
  SELECT
    vertical,
    competencia,
    AVG(media_u6m_empreendimento_pond)    AS media_vertical_u6m,
    STDDEV(media_u6m_empreendimento_pond) AS std_vertical_u6m
  FROM medias
  GROUP BY vertical, competencia
)

SELECT
  m.competencia,
  m.nome_empreendimento,
  m.gestor,
  m.vertical,
  m.cluster,
  m.pct_inadimplencia_mes,
  m.var_pct_mes,
  -- Médias históricas acumulativas
  m.media_hist_empreendimento,
  m.media_hist_empreendimento_pond,
  m.media_hist_vertical,
  m.media_hist_vertical_pond,
  m.media_hist_gestor,
  m.media_hist_gestor_pond,
  m.media_hist_cluster,
  m.media_hist_cluster_pond,
  -- Médias U12M
  m.media_u12m_empreendimento,
  m.media_u12m_empreendimento_pond,
  m.media_u12m_vertical,
  m.media_u12m_vertical_pond,
  m.media_u12m_gestor,
  m.media_u12m_gestor_pond,
  m.media_u12m_cluster,
  m.media_u12m_cluster_pond,
  -- Médias U6M
  m.media_u6m_empreendimento,
  m.media_u6m_empreendimento_pond,
  m.media_u6m_vertical,
  m.media_u6m_vertical_pond,
  m.media_u6m_gestor,
  m.media_u6m_gestor_pond,
  m.media_u6m_cluster,
  m.media_u6m_cluster_pond,
  -- Indicadores derivados
  (m.media_hist_empreendimento_pond - m.media_hist_vertical_pond) AS desvio_vs_vertical,
  try_divide(m.pct_inadimplencia_mes, m.media_hist_vertical_pond) AS indice_performance,
  -- Classificação executiva (existente — inalterada)
  r.ranking_vertical,
  r.ranking_gestor,
  r.tier_vertical,
  r.tendencia,
  r.participacao_inadimplencia_vertical,
  r.participacao_inadimplencia_total,
  -- ============================================================
  -- NOVOS: Z-Scores por benchmark de vertical
  -- ============================================================
  -- Z_36M_vertical: quão distante o empreendimento está da média estrutural
  --   da vertical (todo o histórico). Negativo = abaixo da média (melhor).
  try_divide(
    m.media_hist_empreendimento_pond - b36.media_vertical_36m,
    b36.std_vertical_36m
  ) AS z_36m_vertical,
  -- Z_U12M_vertical: distância relativa vs peers da vertical nos últimos 12 meses.
  --   Corrige o viés de momento do tier_vertical atual.
  try_divide(
    m.media_u12m_empreendimento_pond - bu12.media_vertical_u12m,
    bu12.std_vertical_u12m
  ) AS z_u12m_vertical,
  -- Z_U6M_vertical: distância relativa vs peers da vertical nos últimos 6 meses.
  try_divide(
    m.media_u6m_empreendimento_pond - bu6.media_vertical_u6m,
    bu6.std_vertical_u6m
  ) AS z_u6m_vertical,
  -- tier_u12m_vertical: classificação baseada em Z_U12M_vertical.
  --   TIER 1 = pelo menos 1 desvio padrão ABAIXO da média (inadimplência menor = melhor).
  --   TIER 3 = pelo menos 1 desvio padrão ACIMA da média (inadimplência maior = pior).
  CASE
    WHEN try_divide(
      m.media_u12m_empreendimento_pond - bu12.media_vertical_u12m,
      bu12.std_vertical_u12m
    ) <= -1 THEN 'TIER 1 - Performance Superior'
    WHEN try_divide(
      m.media_u12m_empreendimento_pond - bu12.media_vertical_u12m,
      bu12.std_vertical_u12m
    ) >= 1  THEN 'TIER 3 - Performance Crítica'
    ELSE 'TIER 2 - Dentro do Padrão'
  END AS tier_u12m_vertical,
  m.snapshot_date
FROM
  medias m
    LEFT JOIN rankings r
      ON m.nome_empreendimento = r.nome_empreendimento
      AND m.vertical = r.vertical
      AND m.gestor = r.gestor
      AND m.competencia = r.competencia
    LEFT JOIN benchmark_36m b36
      ON m.vertical = b36.vertical
    LEFT JOIN benchmark_u12m bu12
      ON m.vertical = bu12.vertical
      AND m.competencia = bu12.competencia
    LEFT JOIN benchmark_u6m bu6
      ON m.vertical = bu6.vertical
      AND m.competencia = bu6.competencia
ORDER BY
  m.vertical,
  r.ranking_vertical,
  m.competencia
