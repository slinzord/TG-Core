-- =============================================================================
-- VIEW: sandbox.tgcore_mesa_equity.vw_inadimplencia_acumulada_exec_v1
-- BASE: sandbox.tgcore_mesa_equity.vw_inadimplencia_installment
-- BANCO: Databricks (Spark SQL)
--
-- OBJETIVO:
--   Camada executiva para INADIMPLENCIA ACUMULADA por competencia (foto mensal).
--   Nao soma inadimplencia do mes para formar acumulada.
--   Usa o campo de acumulada nativo da fonte no snapshot fechado.
--
-- BASE OFICIAL DO PERCENTUAL:
--   inadimplencia_acumulada / vencimento_acumulado
--
-- OBS:
--   A view consolida no grao (project_id, competencia, snapshot_date),
--   sem abrir por tipo de parcela.
--   installment_type_description = 'Financiamento' e excluido do calculo.
-- =============================================================================

CREATE OR REPLACE VIEW sandbox.tgcore_mesa_equity.vw_inadimplencia_acumulada_exec_v1 AS

WITH base_snapshot AS (
  SELECT
    i.competencia,
    i.project_id,
    MAX(i.nome_empreendimento) AS nome_empreendimento,
    MAX(i.gestor) AS gestor,
    MAX(i.tipologia) AS vertical,
    MAX(i.cluster) AS cluster,
    i.snapshot_date,
    SUM(i.inadimplencia_mes) AS inadimplencia_mes_valor,
    SUM(i.vencido_mensal) AS vencimento_mes_base,
    SUM(i.inadimplencia_acumulada) AS inadimplencia_acumulada_valor,
    SUM(i.vencimento_acumulado) AS vencimento_acumulado_base
  FROM sandbox.tgcore_mesa_equity.vw_inadimplencia_installment i
  WHERE i.nome_empreendimento IS NOT NULL
    AND i.snapshot_date = ADD_MONTHS(i.competencia, 1)
    AND i.installment_type_description != 'Financiamento'
  GROUP BY
    i.competencia,
    i.project_id,
    i.snapshot_date
),

base_calc AS (
  SELECT
    competencia,
    project_id,
    nome_empreendimento,
    gestor,
    vertical,
    cluster,
    snapshot_date,
    inadimplencia_mes_valor,
    vencimento_mes_base,
    try_divide(inadimplencia_mes_valor, vencimento_mes_base) AS inadimplencia_mes_pct,
    inadimplencia_acumulada_valor,
    vencimento_acumulado_base,
    try_divide(inadimplencia_acumulada_valor, vencimento_acumulado_base) AS inadimplencia_acumulada_pct
  FROM base_snapshot
),

variacoes AS (
  SELECT
    b.*,
    -- Variacoes mensal (foto mensal)
    b.inadimplencia_mes_valor
      - LAG(b.inadimplencia_mes_valor) OVER (
          PARTITION BY b.project_id
          ORDER BY b.competencia
        ) AS delta_mom_mensal_valor,
    b.inadimplencia_mes_pct
      - LAG(b.inadimplencia_mes_pct) OVER (
          PARTITION BY b.project_id
          ORDER BY b.competencia
        ) AS delta_mom_mensal_pct,
    b.inadimplencia_mes_valor
      - LAG(b.inadimplencia_mes_valor, 12) OVER (
          PARTITION BY b.project_id
          ORDER BY b.competencia
        ) AS delta_yoy_mensal_valor,
    b.inadimplencia_mes_pct
      - LAG(b.inadimplencia_mes_pct, 12) OVER (
          PARTITION BY b.project_id
          ORDER BY b.competencia
        ) AS delta_yoy_mensal_pct,

    -- Variacoes acumulada (foto acumulada)
    b.inadimplencia_acumulada_valor
      - LAG(b.inadimplencia_acumulada_valor) OVER (
          PARTITION BY b.project_id
          ORDER BY b.competencia
        ) AS delta_mom_valor,
    b.inadimplencia_acumulada_pct
      - LAG(b.inadimplencia_acumulada_pct) OVER (
          PARTITION BY b.project_id
          ORDER BY b.competencia
        ) AS delta_mom_pct,
    b.inadimplencia_acumulada_valor
      - LAG(b.inadimplencia_acumulada_valor, 12) OVER (
          PARTITION BY b.project_id
          ORDER BY b.competencia
        ) AS delta_yoy_valor,
    b.inadimplencia_acumulada_pct
      - LAG(b.inadimplencia_acumulada_pct, 12) OVER (
          PARTITION BY b.project_id
          ORDER BY b.competencia
        ) AS delta_yoy_pct
  FROM base_calc b
),

tendencias AS (
  SELECT
    v.*,
    -- Medias moveis ponderadas da mensal
    try_divide(
      SUM(v.inadimplencia_mes_valor) OVER (
        PARTITION BY v.project_id
        ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_mes_base) OVER (
        PARTITION BY v.project_id
        ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      )
    ) AS media_u6m_mensal_pct_pond,
    try_divide(
      SUM(v.inadimplencia_mes_valor) OVER (
        PARTITION BY v.project_id
        ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_mes_base) OVER (
        PARTITION BY v.project_id
        ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      )
    ) AS media_u12m_mensal_pct_pond,

    -- Medias moveis ponderadas da acumulada
    try_divide(
      SUM(v.inadimplencia_acumulada_valor) OVER (
        PARTITION BY v.project_id
        ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_acumulado_base) OVER (
        PARTITION BY v.project_id
        ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      )
    ) AS media_u6m_acumulada_pct_pond,
    try_divide(
      SUM(v.inadimplencia_acumulada_valor) OVER (
        PARTITION BY v.project_id
        ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_acumulado_base) OVER (
        PARTITION BY v.project_id
        ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      )
    ) AS media_u12m_acumulada_pct_pond
  FROM variacoes v
),

benchmark_vertical AS (
  SELECT
    vertical,
    competencia,
    AVG(media_u12m_mensal_pct_pond) AS media_benchmark_u12m_mensal,
    STDDEV(media_u12m_mensal_pct_pond) AS std_benchmark_u12m_mensal,
    AVG(media_u12m_acumulada_pct_pond) AS media_benchmark_u12m,
    STDDEV(media_u12m_acumulada_pct_pond) AS std_benchmark_u12m
  FROM tendencias
  GROUP BY vertical, competencia
),

ranking_pre AS (
  SELECT
    t.*,
    -- Ranking/tier baseados na mensal
    RANK() OVER (
      PARTITION BY t.vertical, t.competencia
      ORDER BY t.media_u12m_mensal_pct_pond ASC
    ) AS ranking_vertical_mensal,
    RANK() OVER (
      PARTITION BY t.gestor, t.competencia
      ORDER BY t.media_u12m_mensal_pct_pond ASC
    ) AS ranking_gestor_mensal,
    try_divide(
      t.media_u12m_mensal_pct_pond - b.media_benchmark_u12m_mensal,
      b.std_benchmark_u12m_mensal
    ) AS z_u12m_mensal_vertical,
    CASE
      WHEN t.media_u6m_mensal_pct_pond < t.media_u12m_mensal_pct_pond * 0.95 THEN 'MELHORA'
      WHEN t.media_u6m_mensal_pct_pond > t.media_u12m_mensal_pct_pond * 1.05 THEN 'PIORA'
      ELSE 'ESTÁVEL'
    END AS tendencia_mensal,

    -- Ranking/tier baseados na acumulada
    RANK() OVER (
      PARTITION BY t.vertical, t.competencia
      ORDER BY t.media_u12m_acumulada_pct_pond ASC
    ) AS ranking_vertical,
    RANK() OVER (
      PARTITION BY t.gestor, t.competencia
      ORDER BY t.media_u12m_acumulada_pct_pond ASC
    ) AS ranking_gestor,
    try_divide(
      t.media_u12m_acumulada_pct_pond - b.media_benchmark_u12m,
      b.std_benchmark_u12m
    ) AS z_u12m_acumulada_vertical,
    CASE
      WHEN t.media_u6m_acumulada_pct_pond < t.media_u12m_acumulada_pct_pond * 0.95 THEN 'MELHORA'
      WHEN t.media_u6m_acumulada_pct_pond > t.media_u12m_acumulada_pct_pond * 1.05 THEN 'PIORA'
      ELSE 'ESTÁVEL'
    END AS tendencia_acumulada
  FROM tendencias t
  LEFT JOIN benchmark_vertical b
    ON t.vertical = b.vertical
   AND t.competencia = b.competencia
),

rankings AS (
  SELECT
    r.*,
    CASE
      WHEN z_u12m_mensal_vertical <= -1 THEN 'TIER 1 - Performance Superior'
      WHEN z_u12m_mensal_vertical >=  1 THEN 'TIER 3 - Performance Crítica'
      WHEN z_u12m_mensal_vertical IS NULL THEN NULL
      ELSE 'TIER 2 - Dentro do Padrão'
    END AS tier_vertical_mensal,
    CASE
      WHEN z_u12m_acumulada_vertical <= -1 THEN 'TIER 1 - Performance Superior'
      WHEN z_u12m_acumulada_vertical >=  1 THEN 'TIER 3 - Performance Crítica'
      WHEN z_u12m_acumulada_vertical IS NULL THEN NULL
      ELSE 'TIER 2 - Dentro do Padrão'
    END AS tier_vertical_acumulada
  FROM ranking_pre r
)

-- ==========================
-- DICIONARIO DE INDICADORES
-- ==========================
-- inadimplencia_acumulada_valor:
--   Estoque de inadimplencia da foto mensal da competencia (R$).
--
-- vencimento_acumulado_base:
--   Base acumulada de vencimento usada no denominador (R$).
--
-- inadimplencia_acumulada_pct:
--   Taxa acumulada da foto = inadimplencia_acumulada_valor / vencimento_acumulado_base.
--
-- delta_mom_valor / delta_mom_pct:
--   Variacao mes contra mes (R$ e p.p.) da acumulada.
--
-- delta_yoy_valor / delta_yoy_pct:
--   Variacao contra o mesmo mes do ano anterior (R$ e p.p.).
--
-- media_u6m_acumulada_pct_pond / media_u12m_acumulada_pct_pond:
--   Medias moveis ponderadas da acumulada:
--   SUM(inadimplencia_acumulada_valor) / SUM(vencimento_acumulado_base) na janela.
--
-- tendencia_acumulada:
--   MELHORA/PIORA/ESTAVEL comparando U6M vs U12M (faixa de 5%).
--
-- participacao_acumulada_gestor / vertical / total:
--   Participacao do empreendimento no estoque acumulado do gestor,
--   da vertical e da carteira total na mesma competencia.
--
-- ranking_vertical / ranking_gestor:
--   Ranking por menor U12M ponderada (melhor = 1) na competencia.
--
-- z_u12m_acumulada_vertical:
--   Z-score da U12M ponderada vs benchmark da vertical na competencia.
--
-- tier_vertical_acumulada:
--   TIER 1 (z <= -1), TIER 2 (-1 < z < 1), TIER 3 (z >= 1).

SELECT
  r.competencia,
  r.project_id,
  r.nome_empreendimento,
  r.gestor,
  r.vertical,
  r.cluster,
  r.snapshot_date,

  -- Bloco mensal
  r.inadimplencia_mes_valor,         -- estoque mensal (R$)
  r.vencimento_mes_base,             -- base mensal (R$)
  r.inadimplencia_mes_pct,           -- taxa mensal (%)
  r.delta_mom_mensal_valor,          -- variacao MoM mensal em R$
  r.delta_mom_mensal_pct,            -- variacao MoM mensal em p.p.
  r.delta_yoy_mensal_valor,          -- variacao YoY mensal em R$
  r.delta_yoy_mensal_pct,            -- variacao YoY mensal em p.p.
  r.media_u6m_mensal_pct_pond,       -- media movel ponderada U6M mensal (%)
  r.media_u12m_mensal_pct_pond,      -- media movel ponderada U12M mensal (%)
  r.tendencia_mensal,                -- melhora/piora/estavel (U6M vs U12M mensal)

  r.inadimplencia_acumulada_valor,   -- estoque acumulado (R$)
  r.vencimento_acumulado_base,       -- base acumulada (R$)
  r.inadimplencia_acumulada_pct,     -- taxa acumulada (%)

  r.delta_mom_valor,                 -- variacao MoM em R$
  r.delta_mom_pct,                   -- variacao MoM em p.p.
  r.delta_yoy_valor,                 -- variacao YoY em R$
  r.delta_yoy_pct,                   -- variacao YoY em p.p.

  r.media_u6m_acumulada_pct_pond,    -- media movel ponderada U6M (%)
  r.media_u12m_acumulada_pct_pond,   -- media movel ponderada U12M (%)
  r.tendencia_acumulada,             -- melhora/piora/estavel (U6M vs U12M)

  try_divide(
    r.inadimplencia_acumulada_valor,
    SUM(r.inadimplencia_acumulada_valor) OVER (PARTITION BY r.gestor, r.competencia)
  ) AS participacao_acumulada_gestor, -- fatia no estoque do gestor
  try_divide(
    r.inadimplencia_acumulada_valor,
    SUM(r.inadimplencia_acumulada_valor) OVER (PARTITION BY r.vertical, r.competencia)
  ) AS participacao_acumulada_vertical, -- fatia no estoque da vertical
  try_divide(
    r.inadimplencia_acumulada_valor,
    SUM(r.inadimplencia_acumulada_valor) OVER (PARTITION BY r.competencia)
  ) AS participacao_acumulada_total, -- fatia no estoque total da carteira

  r.ranking_vertical_mensal,         -- ranking mensal na vertical (1 = melhor)
  r.ranking_gestor_mensal,           -- ranking mensal no gestor (1 = melhor)
  r.tier_vertical_mensal,            -- classificacao mensal por z-score
  r.z_u12m_mensal_vertical,          -- distancia mensal em desvios do benchmark

  r.ranking_vertical,                -- ranking acumulado na vertical (1 = melhor)
  r.ranking_gestor,                  -- ranking acumulado no gestor (1 = melhor)
  r.tier_vertical_acumulada,         -- classificacao por z-score
  r.z_u12m_acumulada_vertical        -- distancia em desvios do benchmark
FROM rankings r
ORDER BY
  r.vertical,
  r.ranking_vertical,
  r.competencia;
