-- =============================================================================
-- VIEW: sandbox.tgcore_mesa_equity.vw_inadimplencia_acumulada_exec_v1
-- BASE: sandbox.tgcore_mesa_equity.vw_inadimplencia_installment_financiamento
-- BANCO: Databricks (Spark SQL)
--
-- OBJETIVO:
--   Camada executiva para INADIMPLENCIA por competencia (foto mensal).
--   Expoe tanto a visao MENSAL quanto a ACUMULADA de inadimplencia.
--   Nao soma inadimplencia do mes para formar acumulada.
--   Usa o campo de acumulada nativo da fonte no snapshot fechado.
--
-- CONVENCAO DE NOMES:
--   _mes              = indicador da foto mensal (inadimplencia do mes / base do mes)
--   _acumulada        = indicador da foto acumulada (estoque ate a competencia)
--   _pond             = media ponderada pelo volume (SUM valor / SUM base)
--   sem _pond         = media simples (AVG do percentual, sem ponderacao)
--   _hist             = janela historica expanding window (desde o primeiro mes)
--   _u6m              = janela movel dos ultimos 6 meses
--   _u12m             = janela movel dos ultimos 12 meses
--   _empreendimento   = calculado no nivel do empreendimento (project_id)
--   _vertical         = calculado no nivel da vertical (tipologia)
--   _gestor           = calculado no nivel do portfolio do gestor
--   _cluster          = calculado no nivel do cluster geografico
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
    MAX(i.gestor)              AS gestor,
    MAX(i.tipologia)           AS vertical,
    MAX(i.cluster)             AS cluster,
    i.snapshot_date,
    SUM(i.inadimplencia_mes_sem_financiamento)        AS inadimplencia_mes_valor,
    SUM(i.boletado_mensal_sem_financiamento)          AS vencimento_mes_base,
    SUM(i.inadimplencia_acumulada_sem_financiamento)  AS inadimplencia_acumulada_valor,
    SUM(i.vencimento_acumulado_sem_financiamento)     AS vencimento_acumulado_base
  FROM sandbox.tgcore_mesa_equity.vw_inadimplencia_installment_financiamento i
  WHERE i.nome_empreendimento IS NOT NULL
    AND i.snapshot_date = ADD_MONTHS(i.competencia, 1)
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
    try_divide(inadimplencia_mes_valor,        vencimento_mes_base)        AS inadimplencia_mes_pct,
    inadimplencia_acumulada_valor,
    vencimento_acumulado_base,
    try_divide(inadimplencia_acumulada_valor,  vencimento_acumulado_base)  AS inadimplencia_acumulada_pct
  FROM base_snapshot
),

variacoes AS (
  SELECT
    b.*,

    -- ── Variacoes da mensal (MoM e YoY da foto mensal) ───────────────────────
    b.inadimplencia_mes_valor
      - LAG(b.inadimplencia_mes_valor) OVER (
          PARTITION BY b.project_id ORDER BY b.competencia
        ) AS delta_mom_mensal_valor,
    b.inadimplencia_mes_pct
      - LAG(b.inadimplencia_mes_pct) OVER (
          PARTITION BY b.project_id ORDER BY b.competencia
        ) AS delta_mom_mensal_pct,
    b.inadimplencia_mes_valor
      - LAG(b.inadimplencia_mes_valor, 12) OVER (
          PARTITION BY b.project_id ORDER BY b.competencia
        ) AS delta_yoy_mensal_valor,
    b.inadimplencia_mes_pct
      - LAG(b.inadimplencia_mes_pct, 12) OVER (
          PARTITION BY b.project_id ORDER BY b.competencia
        ) AS delta_yoy_mensal_pct,

    -- ── Variacoes da acumulada (MoM e YoY do estoque acumulado) ──────────────
    b.inadimplencia_acumulada_valor
      - LAG(b.inadimplencia_acumulada_valor) OVER (
          PARTITION BY b.project_id ORDER BY b.competencia
        ) AS delta_mom_acumulada_valor,
    b.inadimplencia_acumulada_pct
      - LAG(b.inadimplencia_acumulada_pct) OVER (
          PARTITION BY b.project_id ORDER BY b.competencia
        ) AS delta_mom_acumulada_pct,
    b.inadimplencia_acumulada_valor
      - LAG(b.inadimplencia_acumulada_valor, 12) OVER (
          PARTITION BY b.project_id ORDER BY b.competencia
        ) AS delta_yoy_acumulada_valor,
    b.inadimplencia_acumulada_pct
      - LAG(b.inadimplencia_acumulada_pct, 12) OVER (
          PARTITION BY b.project_id ORDER BY b.competencia
        ) AS delta_yoy_acumulada_pct
  FROM base_calc b
),

tendencias AS (
  SELECT
    v.*,

    -- ── Medias moveis do empreendimento: mensal ───────────────────────────────
    try_divide(
      SUM(v.inadimplencia_mes_valor) OVER (
        PARTITION BY v.project_id ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_mes_base) OVER (
        PARTITION BY v.project_id ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      )
    ) AS media_u6m_mensal_pct_pond,
    AVG(v.inadimplencia_mes_pct) OVER (
      PARTITION BY v.project_id ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
    ) AS media_u6m_mensal_pct,

    try_divide(
      SUM(v.inadimplencia_mes_valor) OVER (
        PARTITION BY v.project_id ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_mes_base) OVER (
        PARTITION BY v.project_id ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      )
    ) AS media_u12m_mensal_pct_pond,
    AVG(v.inadimplencia_mes_pct) OVER (
      PARTITION BY v.project_id ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
    ) AS media_u12m_mensal_pct,

    -- ── Medias moveis do empreendimento: acumulada ────────────────────────────
    try_divide(
      SUM(v.inadimplencia_acumulada_valor) OVER (
        PARTITION BY v.project_id ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_acumulado_base) OVER (
        PARTITION BY v.project_id ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      )
    ) AS media_u6m_acumulada_pct_pond,
    AVG(v.inadimplencia_acumulada_pct) OVER (
      PARTITION BY v.project_id ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
    ) AS media_u6m_acumulada_pct,

    try_divide(
      SUM(v.inadimplencia_acumulada_valor) OVER (
        PARTITION BY v.project_id ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_acumulado_base) OVER (
        PARTITION BY v.project_id ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      )
    ) AS media_u12m_acumulada_pct_pond,
    AVG(v.inadimplencia_acumulada_pct) OVER (
      PARTITION BY v.project_id ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
    ) AS media_u12m_acumulada_pct,

    -- ── Medias historicas do empreendimento (expanding window desde o inicio) ─
    try_divide(
      SUM(v.inadimplencia_mes_valor) OVER (
        PARTITION BY v.project_id ORDER BY v.competencia
        RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_mes_base) OVER (
        PARTITION BY v.project_id ORDER BY v.competencia
        RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
      )
    ) AS media_hist_empreendimento_pond,
    AVG(v.inadimplencia_mes_pct) OVER (
      PARTITION BY v.project_id ORDER BY v.competencia
      RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    ) AS media_hist_empreendimento,

    -- ── Medias historicas da vertical ─────────────────────────────────────────
    try_divide(
      SUM(v.inadimplencia_mes_valor) OVER (
        PARTITION BY v.vertical ORDER BY v.competencia
        RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_mes_base) OVER (
        PARTITION BY v.vertical ORDER BY v.competencia
        RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
      )
    ) AS media_hist_vertical_pond,
    AVG(v.inadimplencia_mes_pct) OVER (
      PARTITION BY v.vertical ORDER BY v.competencia
      RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    ) AS media_hist_vertical,

    -- ── Medias historicas do gestor ───────────────────────────────────────────
    try_divide(
      SUM(v.inadimplencia_mes_valor) OVER (
        PARTITION BY v.gestor ORDER BY v.competencia
        RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_mes_base) OVER (
        PARTITION BY v.gestor ORDER BY v.competencia
        RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
      )
    ) AS media_hist_gestor_pond,
    AVG(v.inadimplencia_mes_pct) OVER (
      PARTITION BY v.gestor ORDER BY v.competencia
      RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    ) AS media_hist_gestor,

    -- ── Medias historicas do cluster ──────────────────────────────────────────
    try_divide(
      SUM(v.inadimplencia_mes_valor) OVER (
        PARTITION BY v.cluster ORDER BY v.competencia
        RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_mes_base) OVER (
        PARTITION BY v.cluster ORDER BY v.competencia
        RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
      )
    ) AS media_hist_cluster_pond,
    AVG(v.inadimplencia_mes_pct) OVER (
      PARTITION BY v.cluster ORDER BY v.competencia
      RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    ) AS media_hist_cluster,

    -- ── Medias U12M por dimensao ──────────────────────────────────────────────
    -- Vertical
    try_divide(
      SUM(v.inadimplencia_mes_valor) OVER (
        PARTITION BY v.vertical ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_mes_base) OVER (
        PARTITION BY v.vertical ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      )
    ) AS media_u12m_vertical_pond,
    AVG(v.inadimplencia_mes_pct) OVER (
      PARTITION BY v.vertical ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
    ) AS media_u12m_vertical,

    -- Gestor
    try_divide(
      SUM(v.inadimplencia_mes_valor) OVER (
        PARTITION BY v.gestor ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_mes_base) OVER (
        PARTITION BY v.gestor ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      )
    ) AS media_u12m_gestor_pond,
    AVG(v.inadimplencia_mes_pct) OVER (
      PARTITION BY v.gestor ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
    ) AS media_u12m_gestor,

    -- Cluster
    try_divide(
      SUM(v.inadimplencia_mes_valor) OVER (
        PARTITION BY v.cluster ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_mes_base) OVER (
        PARTITION BY v.cluster ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
      )
    ) AS media_u12m_cluster_pond,
    AVG(v.inadimplencia_mes_pct) OVER (
      PARTITION BY v.cluster ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
    ) AS media_u12m_cluster,

    -- ── Medias U6M por dimensao ───────────────────────────────────────────────
    -- Vertical
    try_divide(
      SUM(v.inadimplencia_mes_valor) OVER (
        PARTITION BY v.vertical ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_mes_base) OVER (
        PARTITION BY v.vertical ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      )
    ) AS media_u6m_vertical_pond,
    AVG(v.inadimplencia_mes_pct) OVER (
      PARTITION BY v.vertical ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
    ) AS media_u6m_vertical,

    -- Gestor
    try_divide(
      SUM(v.inadimplencia_mes_valor) OVER (
        PARTITION BY v.gestor ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_mes_base) OVER (
        PARTITION BY v.gestor ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      )
    ) AS media_u6m_gestor_pond,
    AVG(v.inadimplencia_mes_pct) OVER (
      PARTITION BY v.gestor ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
    ) AS media_u6m_gestor,

    -- Cluster
    try_divide(
      SUM(v.inadimplencia_mes_valor) OVER (
        PARTITION BY v.cluster ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      ),
      SUM(v.vencimento_mes_base) OVER (
        PARTITION BY v.cluster ORDER BY v.competencia
        RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
      )
    ) AS media_u6m_cluster_pond,
    AVG(v.inadimplencia_mes_pct) OVER (
      PARTITION BY v.cluster ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
    ) AS media_u6m_cluster,

    -- ── Maturidade: meses com dados ate a competencia atual ───────────────────
    COUNT(*) OVER (
      PARTITION BY v.project_id
      ORDER BY v.competencia
      ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    ) AS meses_ate_agora,

    -- ── Somas U12M brutas (numerador/denominador) para benchmark ponderado ────
    SUM(v.inadimplencia_mes_valor) OVER (
      PARTITION BY v.project_id ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
    ) AS soma_inadimpl_mes_u12m,
    SUM(v.vencimento_mes_base) OVER (
      PARTITION BY v.project_id ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
    ) AS soma_venc_mes_u12m,
    SUM(v.inadimplencia_acumulada_valor) OVER (
      PARTITION BY v.project_id ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
    ) AS soma_inadimpl_acum_u12m,
    SUM(v.vencimento_acumulado_base) OVER (
      PARTITION BY v.project_id ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 11 MONTHS PRECEDING AND CURRENT ROW
    ) AS soma_venc_acum_u12m,

    -- ── Somas U6M brutas para conferencia da media_u6m_mensal_pct_pond ─────────
    SUM(v.inadimplencia_mes_valor) OVER (
      PARTITION BY v.project_id ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
    ) AS soma_inadimpl_mes_u6m,
    SUM(v.vencimento_mes_base) OVER (
      PARTITION BY v.project_id ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
    ) AS soma_venc_mes_u6m,

    -- ── Somas U6M brutas para conferencia da media_u6m_acumulada_pct_pond ──────
    SUM(v.inadimplencia_acumulada_valor) OVER (
      PARTITION BY v.project_id ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
    ) AS soma_inadimpl_acum_u6m,
    SUM(v.vencimento_acumulado_base) OVER (
      PARTITION BY v.project_id ORDER BY v.competencia
      RANGE BETWEEN INTERVAL 5 MONTHS PRECEDING AND CURRENT ROW
    ) AS soma_venc_acum_u6m
  FROM variacoes v
),

-- Benchmark da vertical: media e desvio padrao do U12M ponderado entre os
-- empreendimentos da mesma vertical e competencia. Usado no z-score e tier_vertical.
benchmark_vertical AS (
  SELECT
    vertical,
    competencia,
    -- Media ponderada pelo volume (SUM/SUM) em vez de AVG dos percentuais
    try_divide(
      SUM(soma_inadimpl_mes_u12m),
      SUM(soma_venc_mes_u12m)
    )                                     AS media_benchmark_mensal,
    STDDEV(media_u12m_mensal_pct_pond)    AS std_benchmark_mensal,
    try_divide(
      SUM(soma_inadimpl_acum_u12m),
      SUM(soma_venc_acum_u12m)
    )                                     AS media_benchmark_acumulada,
    STDDEV(media_u12m_acumulada_pct_pond) AS std_benchmark_acumulada
  FROM tendencias
  GROUP BY vertical, competencia
),

-- Benchmark do gestor: media e desvio padrao do U12M ponderado entre os
-- empreendimentos do mesmo gestor e competencia. Usado no z-score e tier_gestor.
benchmark_gestor AS (
  SELECT
    gestor,
    competencia,
    try_divide(
      SUM(soma_inadimpl_mes_u12m),
      SUM(soma_venc_mes_u12m)
    )                                     AS media_benchmark_mensal,
    STDDEV(media_u12m_mensal_pct_pond)    AS std_benchmark_mensal,
    try_divide(
      SUM(soma_inadimpl_acum_u12m),
      SUM(soma_venc_acum_u12m)
    )                                     AS media_benchmark_acumulada,
    STDDEV(media_u12m_acumulada_pct_pond) AS std_benchmark_acumulada
  FROM tendencias
  GROUP BY gestor, competencia
),

ranking_pre AS (
  SELECT
    t.*,

    -- ── Rankings pela mensal (1 = menor inadimplencia = melhor) ─────────────
    -- Metrica: inadimplencia_mes_pct (snapshot), alinhada com o criterio do tier
    RANK() OVER (
      PARTITION BY t.vertical, t.competencia
      ORDER BY t.inadimplencia_mes_pct ASC
    ) AS ranking_vertical_mensal,
    RANK() OVER (
      PARTITION BY t.gestor, t.competencia
      ORDER BY t.inadimplencia_mes_pct ASC
    ) AS ranking_gestor_mensal,

    try_divide(
      t.media_u12m_mensal_pct_pond - bv.media_benchmark_mensal,
      bv.std_benchmark_mensal
    ) AS z_u12m_mensal_vertical,
    try_divide(
      t.media_u12m_mensal_pct_pond - bg.media_benchmark_mensal,
      bg.std_benchmark_mensal
    ) AS z_u12m_mensal_gestor,

    CASE
      WHEN t.media_u6m_mensal_pct_pond < t.media_u12m_mensal_pct_pond * 0.95 THEN 'MELHORA'
      WHEN t.media_u6m_mensal_pct_pond > t.media_u12m_mensal_pct_pond * 1.05 THEN 'PIORA'
      ELSE 'ESTÁVEL'
    END AS tendencia_mensal,

    -- ── Rankings pela acumulada (1 = menor inadimplencia = melhor) ──────────
    -- Metrica: inadimplencia_acumulada_pct (snapshot), alinhada com o criterio do tier
    RANK() OVER (
      PARTITION BY t.vertical, t.competencia
      ORDER BY t.inadimplencia_acumulada_pct ASC
    ) AS ranking_vertical_acumulada,
    RANK() OVER (
      PARTITION BY t.gestor, t.competencia
      ORDER BY t.inadimplencia_acumulada_pct ASC
    ) AS ranking_gestor_acumulada,

    try_divide(
      t.media_u12m_acumulada_pct_pond - bv.media_benchmark_acumulada,
      bv.std_benchmark_acumulada
    ) AS z_u12m_acumulada_vertical,
    try_divide(
      t.media_u12m_acumulada_pct_pond - bg.media_benchmark_acumulada,
      bg.std_benchmark_acumulada
    ) AS z_u12m_acumulada_gestor,

    CASE
      WHEN t.media_u6m_acumulada_pct_pond < t.media_u12m_acumulada_pct_pond * 0.95 THEN 'MELHORA'
      WHEN t.media_u6m_acumulada_pct_pond > t.media_u12m_acumulada_pct_pond * 1.05 THEN 'PIORA'
      ELSE 'ESTÁVEL'
    END AS tendencia_acumulada,

    -- ── Taxas agregadas por vertical e gestor (base para tiers de dimensao) ──
    -- Calculadas como inadimplencia ponderada (valor / base) na competencia
    try_divide(
      SUM(t.inadimplencia_mes_valor)      OVER (PARTITION BY t.vertical, t.competencia),
      SUM(t.vencimento_mes_base)          OVER (PARTITION BY t.vertical, t.competencia)
    ) AS pct_mes_vertical,
    try_divide(
      SUM(t.inadimplencia_acumulada_valor) OVER (PARTITION BY t.vertical, t.competencia),
      SUM(t.vencimento_acumulado_base)     OVER (PARTITION BY t.vertical, t.competencia)
    ) AS pct_acum_vertical,
    try_divide(
      SUM(t.inadimplencia_mes_valor)      OVER (PARTITION BY t.gestor, t.competencia),
      SUM(t.vencimento_mes_base)          OVER (PARTITION BY t.gestor, t.competencia)
    ) AS pct_mes_gestor,
    try_divide(
      SUM(t.inadimplencia_acumulada_valor) OVER (PARTITION BY t.gestor, t.competencia),
      SUM(t.vencimento_acumulado_base)     OVER (PARTITION BY t.gestor, t.competencia)
    ) AS pct_acum_gestor

  FROM tendencias t
  LEFT JOIN benchmark_vertical bv
    ON t.vertical    = bv.vertical
   AND t.competencia = bv.competencia
  LEFT JOIN benchmark_gestor bg
    ON t.gestor      = bg.gestor
   AND t.competencia = bg.competencia
),

rankings AS (
  SELECT
    r.*,

    -- ══════════════════════════════════════════════════════════════════════════
    -- TIERS — thresholds absolutos por tipologia
    -- Incorporação : mensal ≤15% T1/≤20% T2/>20% T3 | acum. ≤%3 T1/≤6% T2/>6% T3
    -- Lot./Cond.   : mensal ≤25% T1/≤30% T2/>25% T3 | acum. ≤3% T1/≤6% T2/>6% T3
    -- meses_ate_agora < 6 → NULL (sem dados suficientes para classificar)
    -- ══════════════════════════════════════════════════════════════════════════

    -- ── 1. Tier empreendimento — mensal ───────────────────────────────────────
    CASE
      WHEN r.meses_ate_agora < 6 THEN NULL
      WHEN r.vertical = 'Incorporação' THEN
        CASE
          WHEN r.inadimplencia_mes_pct > 0.20 THEN 'TIER 3 - Crítico'
          WHEN r.inadimplencia_mes_pct > 0.15 THEN 'TIER 2 - Atenção'
          ELSE 'TIER 1 - Bom'
        END
      ELSE
        CASE
          WHEN r.inadimplencia_mes_pct > 0.30 THEN 'TIER 3 - Crítico'
          WHEN r.inadimplencia_mes_pct > 0.25 THEN 'TIER 2 - Atenção'
          ELSE 'TIER 1 - Bom'
        END
    END AS tier_empreendimento_mensal,

    -- ── 2. Tier empreendimento — acumulada ────────────────────────────────────
    -- Threshold unificado (Incorporação = Urbanismo): ≤3% T1/≤5% T2/>5% T3
    CASE
      WHEN r.meses_ate_agora < 6                        THEN NULL
      WHEN r.inadimplencia_acumulada_pct > 0.06         THEN 'TIER 3 - Crítico'
      WHEN r.inadimplencia_acumulada_pct > 0.03         THEN 'TIER 2 - Atenção'
      ELSE 'TIER 1 - Bom'
    END AS tier_empreendimento_acumulada,

    -- ── 3. Tier vertical — mensal (taxa ponderada da vertical na competencia) ─
    CASE
      WHEN r.meses_ate_agora < 6 THEN NULL
      WHEN r.vertical = 'Incorporação' THEN
        CASE
          WHEN r.pct_mes_vertical > 0.20 THEN 'TIER 3 - Crítico'
          WHEN r.pct_mes_vertical > 0.15 THEN 'TIER 2 - Atenção'
          ELSE 'TIER 1 - Bom'
        END
      ELSE
        CASE
          WHEN r.pct_mes_vertical > 0.30 THEN 'TIER 3 - Crítico'
          WHEN r.pct_mes_vertical > 0.25 THEN 'TIER 2 - Atenção'
          ELSE 'TIER 1 - Bom'
        END
    END AS tier_vertical_mensal,

    -- ── 4. Tier vertical — acumulada ──────────────────────────────────────────
    -- Threshold unificado: ≤3% T1/≤5% T2/>5% T3
    CASE
      WHEN r.meses_ate_agora < 6              THEN NULL
      WHEN r.pct_acum_vertical > 0.06        THEN 'TIER 3 - Crítico'
      WHEN r.pct_acum_vertical > 0.03         THEN 'TIER 2 - Atenção'
      ELSE 'TIER 1 - Bom'
    END AS tier_vertical_acumulada,

    -- ── 5. Tier gestor — mensal (taxa ponderada do gestor na competencia) ─────
    CASE
      WHEN r.meses_ate_agora < 6 THEN NULL
      WHEN r.vertical = 'Incorporação' THEN
        CASE
          WHEN r.pct_mes_gestor > 0.20 THEN 'TIER 3 - Crítico'
          WHEN r.pct_mes_gestor > 0.15 THEN 'TIER 2 - Atenção'
          ELSE 'TIER 1 - Bom'
        END
      ELSE
        CASE
          WHEN r.pct_mes_gestor > 0.30 THEN 'TIER 3 - Crítico'
          WHEN r.pct_mes_gestor > 0.25 THEN 'TIER 2 - Atenção'
          ELSE 'TIER 1 - Bom'
        END
    END AS tier_gestor_mensal,

    -- ── 6. Tier gestor — acumulada ────────────────────────────────────────────
    -- Threshold unificado: ≤3% T1/≤5% T2/>5% T3
    CASE
      WHEN r.meses_ate_agora < 6            THEN NULL
      WHEN r.pct_acum_gestor > 0.06         THEN 'TIER 3 - Crítico'
      WHEN r.pct_acum_gestor > 0.03         THEN 'TIER 2 - Atenção'
      ELSE 'TIER 1 - Bom'
    END AS tier_gestor_acumulada,

    -- ── 7. Tier empreendimento — consolidado (pior dos dois critérios) ────────
    -- Acumulada unificada (≤3%/≤5%/>5%); mensal mantém distinção por tipologia
    CASE
      WHEN r.meses_ate_agora < 6 THEN NULL
      WHEN r.vertical = 'Incorporação' THEN
        CASE
          WHEN r.inadimplencia_mes_pct > 0.20 OR r.inadimplencia_acumulada_pct > 0.06 THEN 'TIER 3 - Crítico'
          WHEN r.inadimplencia_mes_pct > 0.15 OR r.inadimplencia_acumulada_pct > 0.03 THEN 'TIER 2 - Atenção'
          ELSE 'TIER 1 - Bom'
        END
      ELSE  -- Urbanismo
        CASE
          WHEN r.inadimplencia_mes_pct > 0.30 OR r.inadimplencia_acumulada_pct > 0.06 THEN 'TIER 3 - Crítico'
          WHEN r.inadimplencia_mes_pct > 0.25 OR r.inadimplencia_acumulada_pct > 0.03 THEN 'TIER 2 - Atenção'
          ELSE 'TIER 1 - Bom'
        END
    END AS tier_empreendimento,

    -- ── 8. Tier vertical — consolidado ────────────────────────────────────────
    -- Acumulada unificada (≤3%/≤5%/>5%); mensal mantém distinção por tipologia
    CASE
      WHEN r.meses_ate_agora < 6 THEN NULL
      WHEN r.vertical = 'Incorporação' THEN
        CASE
          WHEN r.pct_mes_vertical > 0.20 OR r.pct_acum_vertical > 0.06 THEN 'TIER 3 - Crítico'
          WHEN r.pct_mes_vertical > 0.15 OR r.pct_acum_vertical > 0.03 THEN 'TIER 2 - Atenção'
          ELSE 'TIER 1 - Bom'
        END
      ELSE  -- Urbanismo
        CASE
          WHEN r.pct_mes_vertical > 0.30 OR r.pct_acum_vertical > 0.06 THEN 'TIER 3 - Crítico'
          WHEN r.pct_mes_vertical > 0.25 OR r.pct_acum_vertical > 0.03 THEN 'TIER 2 - Atenção'
          ELSE 'TIER 1 - Bom'
        END
    END AS tier_vertical,

    -- ── 9. Tier gestor — consolidado ──────────────────────────────────────────
    -- Acumulada unificada (≤3%/≤5%/>5%); mensal mantém distinção por tipologia
    CASE
      WHEN r.meses_ate_agora < 6 THEN NULL
      WHEN r.vertical = 'Incorporação' THEN
        CASE
          WHEN r.pct_mes_gestor > 0.20 OR r.pct_acum_gestor > 0.06 THEN 'TIER 3 - Crítico'
          WHEN r.pct_mes_gestor > 0.15 OR r.pct_acum_gestor > 0.03 THEN 'TIER 2 - Atenção'
          ELSE 'TIER 1 - Bom'
        END
      ELSE  -- Urbanismo
        CASE
          WHEN r.pct_mes_gestor > 0.30 OR r.pct_acum_gestor > 0.06 THEN 'TIER 3 - Crítico'
          WHEN r.pct_mes_gestor > 0.25 OR r.pct_acum_gestor > 0.03 THEN 'TIER 2 - Atenção'
          ELSE 'TIER 1 - Bom'
        END
    END AS tier_gestor

  FROM ranking_pre r
)

SELECT
  r.competencia,
  r.project_id,
  r.nome_empreendimento,
  r.gestor,
  r.vertical,
  r.cluster,
  r.snapshot_date,

  -- ── Bloco mensal ─────────────────────────────────────────────────────────────
  r.inadimplencia_mes_valor,              -- estoque de inadimplencia do mes (R$)
  r.vencimento_mes_base,                  -- base de vencimento do mes (R$)
  r.inadimplencia_mes_pct,                -- taxa mensal = valor / base (%)
  r.delta_mom_mensal_valor,               -- variacao MoM mensal (R$)
  r.delta_mom_mensal_pct,                 -- variacao MoM mensal (p.p.)
  r.delta_yoy_mensal_valor,               -- variacao YoY mensal (R$)
  r.delta_yoy_mensal_pct,                 -- variacao YoY mensal (p.p.)
  r.media_u6m_mensal_pct_pond,            -- media ponderada U6M mensal (%)
  r.media_u6m_mensal_pct,                 -- media simples U6M mensal (%)
  r.media_u12m_mensal_pct_pond,           -- media ponderada U12M mensal (%)
  r.media_u12m_mensal_pct,                -- media simples U12M mensal (%)
  r.tendencia_mensal,                     -- MELHORA/ESTAVEL/PIORA pelo U6M vs U12M mensal

  -- ── Bloco acumulada ──────────────────────────────────────────────────────────
  r.inadimplencia_acumulada_valor,        -- estoque acumulado ate a competencia (R$)
  r.vencimento_acumulado_base,            -- base de vencimento acumulada (R$)
  r.inadimplencia_acumulada_pct,          -- taxa acumulada = valor / base (%)
  r.delta_mom_acumulada_valor,            -- variacao MoM acumulada (R$)
  r.delta_mom_acumulada_pct,              -- variacao MoM acumulada (p.p.)
  r.delta_yoy_acumulada_valor,            -- variacao YoY acumulada (R$)
  r.delta_yoy_acumulada_pct,              -- variacao YoY acumulada (p.p.)
  r.media_u6m_acumulada_pct_pond,         -- media ponderada U6M acumulada (%)
  r.media_u6m_acumulada_pct,              -- media simples U6M acumulada (%)
  r.media_u12m_acumulada_pct_pond,        -- media ponderada U12M acumulada (%)
  r.media_u12m_acumulada_pct,             -- media simples U12M acumulada (%)
  r.tendencia_acumulada,                  -- MELHORA/ESTAVEL/PIORA pelo U6M vs U12M acumulada

  -- ── Bloco historico (expanding window desde o inicio) ────────────────────────
  r.media_hist_empreendimento_pond,       -- media ponderada historica empreendimento (%)
  r.media_hist_empreendimento,            -- media simples historica empreendimento (%)
  r.media_hist_vertical_pond,             -- media ponderada historica vertical (%)
  r.media_hist_vertical,                  -- media simples historica vertical (%)
  r.media_hist_gestor_pond,               -- media ponderada historica gestor (%)
  r.media_hist_gestor,                    -- media simples historica gestor (%)
  r.media_hist_cluster_pond,              -- media ponderada historica cluster (%)
  r.media_hist_cluster,                   -- media simples historica cluster (%)

  -- ── Bloco U12M por dimensao ───────────────────────────────────────────────────
  r.media_u12m_vertical_pond,             -- media ponderada U12M vertical (%)
  r.media_u12m_vertical,                  -- media simples U12M vertical (%)
  r.media_u12m_gestor_pond,               -- media ponderada U12M gestor (%)
  r.media_u12m_gestor,                    -- media simples U12M gestor (%)
  r.media_u12m_cluster_pond,              -- media ponderada U12M cluster (%)
  r.media_u12m_cluster,                   -- media simples U12M cluster (%)

  -- ── Bloco U6M por dimensao ────────────────────────────────────────────────────
  r.media_u6m_vertical_pond,              -- media ponderada U6M vertical (%)
  r.media_u6m_vertical,                   -- media simples U6M vertical (%)
  r.media_u6m_gestor_pond,                -- media ponderada U6M gestor (%)
  r.media_u6m_gestor,                     -- media simples U6M gestor (%)
  r.media_u6m_cluster_pond,               -- media ponderada U6M cluster (%)
  r.media_u6m_cluster,                    -- media simples U6M cluster (%)

  -- ── Participacao no estoque acumulado ─────────────────────────────────────────
  try_divide(
    r.inadimplencia_acumulada_valor,
    SUM(r.inadimplencia_acumulada_valor) OVER (PARTITION BY r.gestor,   r.competencia)
  ) AS participacao_acumulada_gestor,     -- fatia no estoque acumulado do gestor (%)
  try_divide(
    r.inadimplencia_acumulada_valor,
    SUM(r.inadimplencia_acumulada_valor) OVER (PARTITION BY r.vertical, r.competencia)
  ) AS participacao_acumulada_vertical,   -- fatia no estoque acumulado da vertical (%)
  try_divide(
    r.inadimplencia_acumulada_valor,
    SUM(r.inadimplencia_acumulada_valor) OVER (PARTITION BY r.competencia)
  ) AS participacao_acumulada_total,      -- fatia no estoque acumulado total (%)

  -- ── Rankings (1 = menor inadimplencia = melhor) ───────────────────────────────
  -- Metrica: snapshot (inadimplencia_*_pct), alinhada com o criterio do tier
  r.ranking_vertical_mensal,              -- posicao na vertical pela taxa mensal snapshot
  r.ranking_gestor_mensal,                -- posicao no gestor pela taxa mensal snapshot
  r.ranking_vertical_acumulada,           -- posicao na vertical pela taxa acumulada snapshot
  r.ranking_gestor_acumulada,             -- posicao no gestor pela taxa acumulada snapshot

  -- ── Tiers — thresholds por tipologia ─────────────────────────────────────────
  -- Acumulada (unificada): ≤3% T1/≤5% T2/>5% T3  (igual para Incorporação e Urbanismo)
  -- Incorporação — mensal: ≤15% T1/≤20% T2/>20% T3
  -- Urbanismo    — mensal: ≤20% T1/≤25% T2/>25% T3
  -- NULL quando meses_ate_agora < 6 (dados insuficientes)
  r.tier_empreendimento_mensal,           -- tier do empreendimento pela taxa mensal
  r.tier_empreendimento_acumulada,        -- tier do empreendimento pela taxa acumulada
  r.tier_empreendimento,                  -- tier do empreendimento consolidado (pior dos dois)
  r.tier_vertical_mensal,                 -- tier da vertical (taxa ponderada mensal)
  r.tier_vertical_acumulada,              -- tier da vertical (taxa ponderada acumulada)
  r.tier_vertical,                        -- tier da vertical consolidado (pior dos dois)
  r.tier_gestor_mensal,                   -- tier do gestor (taxa ponderada mensal)
  r.tier_gestor_acumulada,                -- tier do gestor (taxa ponderada acumulada)
  r.tier_gestor,                          -- tier do gestor consolidado (pior dos dois)

  -- ── Maturidade ────────────────────────────────────────────────────────────────
  r.meses_ate_agora,                     -- meses com dados ate a competencia (guard < 6 → tier NULL)

  -- ── Memoria de calculo: numerador / denominador brutos (para auditoria) ───────
  -- Mensal U6M:   soma_inadimpl_mes_u6m  / soma_venc_mes_u6m  = media_u6m_mensal_pct_pond
  -- Mensal U12M:  soma_inadimpl_mes_u12m / soma_venc_mes_u12m = media_u12m_mensal_pct_pond
  -- Acum U6M:     soma_inadimpl_acum_u6m / soma_venc_acum_u6m = media_u6m_acumulada_pct_pond
  -- Acum U12M:    soma_inadimpl_acum_u12m/ soma_venc_acum_u12m= media_u12m_acumulada_pct_pond
  r.soma_inadimpl_mes_u6m,
  r.soma_venc_mes_u6m,
  r.soma_inadimpl_mes_u12m,
  r.soma_venc_mes_u12m,
  r.soma_inadimpl_acum_u6m,
  r.soma_venc_acum_u6m,
  r.soma_inadimpl_acum_u12m,
  r.soma_venc_acum_u12m

FROM rankings r
ORDER BY
  r.vertical,
  r.ranking_vertical_acumulada,
  r.competencia;
