-- =============================================================================
-- VIEW: sandbox.tgcore_mesa_equity.vw_modelo_inadimplencia_analitico
-- BASE:  sandbox.tgcore_mesa_equity.vw_carteira_mensal
-- BANCO: Databricks (Spark SQL)
--
-- OBJETIVO:
--   View analítica de inadimplência com:
--   - Remoção de outliers via IQR por empreendimento
--     (captura picos de financiamento na incorporação automaticamente)
--   - Médias estruturais: histórica, anual, U12M, U6M
--   - Volatilidade: stddev histórica, stddev U12M, coeficiente de variação
--   - Tendência: slope linear U6M (negativo = melhorando, positivo = piorando)
--   - Contagem de observações nas janelas (detecta histórico incompleto)
-- =============================================================================

CREATE OR REPLACE VIEW sandbox.tgcore_mesa_equity.vw_modelo_inadimplencia_analitico AS

WITH base AS (
  SELECT
    CAST(competencia AS DATE) AS competencia,
    project_id,
    nome_empreendimento,
    gestor,
    tipologia,
    holding,
    cluster,
    boletado_mensal,
    recebido_total_mes,
    pct_inadimplencia_mes
  FROM sandbox.tgcore_mesa_equity.vw_carteira_mensal
  WHERE pct_inadimplencia_mes IS NOT NULL
    AND tipo_registro = 'historico'
),

iqr_bounds AS (
  SELECT
    nome_empreendimento,
    percentile_approx(pct_inadimplencia_mes, 0.25) AS q1,
    percentile_approx(pct_inadimplencia_mes, 0.75) AS q3
  FROM base
  GROUP BY nome_empreendimento
),

filtered AS (
  SELECT b.*
  FROM base b
  JOIN iqr_bounds i
    ON b.nome_empreendimento = i.nome_empreendimento
  WHERE b.pct_inadimplencia_mes >= i.q1 - 1.5 * (i.q3 - i.q1)
    AND b.pct_inadimplencia_mes <= i.q3 + 1.5 * (i.q3 - i.q1)
)

SELECT
  competencia,
  project_id,
  nome_empreendimento,
  gestor,
  tipologia,
  holding,
  cluster,
  boletado_mensal,
  recebido_total_mes,
  pct_inadimplencia_mes,

  -- -------------------------------------------------------------------------
  -- MÉDIAS ESTRUTURAIS
  -- -------------------------------------------------------------------------
  AVG(pct_inadimplencia_mes) OVER (
    PARTITION BY nome_empreendimento
  ) AS media_historica,

  AVG(pct_inadimplencia_mes) OVER (
    PARTITION BY nome_empreendimento, YEAR(competencia)
  ) AS media_anual,

  AVG(pct_inadimplencia_mes) OVER (
    PARTITION BY nome_empreendimento
    ORDER BY competencia
    ROWS BETWEEN 11 PRECEDING AND CURRENT ROW
  ) AS media_u12m,

  AVG(pct_inadimplencia_mes) OVER (
    PARTITION BY nome_empreendimento
    ORDER BY competencia
    ROWS BETWEEN 5 PRECEDING AND CURRENT ROW
  ) AS media_u6m,

  -- -------------------------------------------------------------------------
  -- VOLATILIDADE
  -- Diferencia projetos estáveis de voláteis com mesma média.
  -- cv_historico (coeficiente de variação) permite comparar projetos
  -- de escalas diferentes: cv alto = comportamento errático = maior risco.
  -- -------------------------------------------------------------------------
  STDDEV(pct_inadimplencia_mes) OVER (
    PARTITION BY nome_empreendimento
  ) AS stddev_historica,

  STDDEV(pct_inadimplencia_mes) OVER (
    PARTITION BY nome_empreendimento
    ORDER BY competencia
    ROWS BETWEEN 11 PRECEDING AND CURRENT ROW
  ) AS stddev_u12m,

  ROUND(
    STDDEV(pct_inadimplencia_mes) OVER (PARTITION BY nome_empreendimento)
    / NULLIF(AVG(pct_inadimplencia_mes) OVER (PARTITION BY nome_empreendimento), 0),
    4
  ) AS cv_historico,

  -- -------------------------------------------------------------------------
  -- TENDÊNCIA U6M
  -- Slope da regressão linear dos últimos 6 meses.
  -- Negativo = inadimplência caindo (melhorando).
  -- Positivo = inadimplência subindo (piorando).
  -- Escala: pp por segundo (use para comparação relativa, não absoluta).
  -- -------------------------------------------------------------------------
  REGR_SLOPE(
    pct_inadimplencia_mes,
    CAST(unix_timestamp(competencia) AS DOUBLE)
  ) OVER (
    PARTITION BY nome_empreendimento
    ORDER BY competencia
    ROWS BETWEEN 5 PRECEDING AND CURRENT ROW
  ) AS tendencia_u6m,

  -- -------------------------------------------------------------------------
  -- CONTAGEM DE OBSERVAÇÕES NAS JANELAS
  -- count_u12m < 12 indica projeto novo com histórico insuficiente.
  -- Use para filtrar ou sinalizar médias U12M/U6M não representativas.
  -- -------------------------------------------------------------------------
  COUNT(*) OVER (
    PARTITION BY nome_empreendimento
    ORDER BY competencia
    ROWS BETWEEN 11 PRECEDING AND CURRENT ROW
  ) AS count_u12m,

  COUNT(*) OVER (
    PARTITION BY nome_empreendimento
    ORDER BY competencia
    ROWS BETWEEN 5 PRECEDING AND CURRENT ROW
  ) AS count_u6m

FROM filtered
