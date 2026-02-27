// src/components/DashboardV5.jsx — Layout redesenhado: hierarquia executiva, sem redundâncias
import { useState, useMemo } from 'react'
import { clsx } from 'clsx'
import {
  ComposedChart, BarChart, Bar, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, LabelList, Cell,
} from 'recharts'
import { FilterBar } from './FilterBar'
import { formatarData, formatarPercentual, formatarMoeda } from '../utils/dataUtils'

// ── Design tokens ─────────────────────────────────────────────────────────────
const T = {
  teal:       '#0d9488',
  tealLight:  '#ccfbf1',
  success:    '#059669',
  successBg:  '#ecfdf5',
  danger:     '#dc2626',
  dangerBg:   '#fef2f2',
  warning:    '#d97706',
  warningBg:  '#fffbeb',
  blue:       '#2563eb',
  blueBg:     '#eff6ff',
  violet:     '#7c3aed',
  muted:      '#64748b',
  subtle:     '#94a3b8',
  border:     '#e2e8f0',
  surface:    '#f8fafc',
}

function fmtCompact(v) {
  if (v == null) return '—'
  if (v >= 1e9) return `R$ ${(v / 1e9).toFixed(1)}B`
  if (v >= 1e6) return `R$ ${(v / 1e6).toFixed(1)}M`
  if (v >= 1e3) return `R$ ${(v / 1e3).toFixed(0)}K`
  return `R$ ${v.toFixed(0)}`
}

function fmtDelta(v) {
  if (v == null || Number.isNaN(v)) return null
  const abs = Math.abs(v).toFixed(1)
  return `${v >= 0 ? '+' : '−'}${abs}%`
}

function inadimColor(pct) {
  if (pct > 10) return T.danger
  if (pct > 5)  return T.warning
  return T.success
}

function eficColor(v) {
  if (v == null) return T.muted
  if (v >= 95)  return '#065f46'
  if (v >= 85)  return T.success
  if (v >= 75)  return T.warning
  return T.danger
}

// ── Heatmap helper ────────────────────────────────────────────────────────────
function heatmapBg(value, min, max, invert = false) {
  if (value == null || min === max) return 'transparent'
  const ratio = (value - min) / (max - min)
  const t = invert ? 1 - ratio : ratio
  // green → yellow → red
  if (t <= 0.5) {
    const s = t / 0.5
    return `rgba(${Math.round(5 + 208 * s)}, ${Math.round(150 - 30 * s)}, ${Math.round(105 - 75 * s)}, 0.12)`
  }
  const s = (t - 0.5) / 0.5
  return `rgba(${Math.round(213 + 7 * s)}, ${Math.round(120 - 82 * s)}, ${Math.round(30 - 4 * s)}, 0.15)`
}

// ── Section divider ───────────────────────────────────────────────────────────
function Section({ label, right }) {
  return (
    <div className="flex items-center gap-3 mb-4 mt-8">
      <span className="text-[10px] font-bold uppercase tracking-[1px] whitespace-nowrap" style={{ color: T.teal }}>
        {label}
      </span>
      <div className="flex-1 h-px" style={{ background: T.border }} />
      {right && <div className="shrink-0">{right}</div>}
    </div>
  )
}

// ── Delta badge ───────────────────────────────────────────────────────────────
function Delta({ label, valor, invert = false }) {
  const txt = fmtDelta(valor)
  if (!txt) return null
  const isPos = (valor ?? 0) >= 0
  const good = invert ? !isPos : isPos
  return (
    <span
      className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-bold"
      style={{
        background: good ? T.successBg : T.dangerBg,
        color: good ? T.success : T.danger,
      }}
    >
      {label} {txt}
    </span>
  )
}

// ── KPI Hero Card ─────────────────────────────────────────────────────────────
function KpiCard({ titulo, valor, sub, deltaMoM, deltaYoY, invertDelta, cor, icon }) {
  return (
    <div
      className="rounded-xl p-5 flex flex-col gap-2"
      style={{ background: '#fff', border: `1px solid ${T.border}`, borderLeft: `4px solid ${cor}` }}
    >
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-[0.6px]" style={{ color: T.muted }}>
          {titulo}
        </span>
        {icon}
      </div>
      <div className="text-[26px] font-extrabold tracking-tight leading-none" style={{ color: cor }}>
        {valor}
      </div>
      {sub && (
        <div className="text-[11px] font-medium" style={{ color: T.subtle }}>
          {sub}
        </div>
      )}
      <div className="flex items-center gap-1.5 mt-1">
        <Delta label="MoM" valor={deltaMoM} invert={invertDelta} />
        <Delta label="YoY" valor={deltaYoY} invert={invertDelta} />
      </div>
    </div>
  )
}

// ── Alert strip ───────────────────────────────────────────────────────────────
function AlertStrip({ alertas }) {
  const [hidden, setHidden] = useState(false)
  if (!alertas?.length || hidden) return null
  const worst = alertas.find(a => a.tipo === 'danger') || alertas[0]
  const isDanger = worst.tipo === 'danger'
  return (
    <div
      className="flex items-center gap-3 px-4 py-2.5 rounded-lg mb-5"
      style={{
        background: isDanger ? T.dangerBg : T.warningBg,
        border: `1px solid ${isDanger ? '#fca5a5' : '#fde68a'}`,
      }}
    >
      <span className="text-[13px] font-semibold flex-1" style={{ color: isDanger ? T.danger : T.warning }}>
        {isDanger ? '🔴' : '⚠️'} {worst.msg}
        {alertas.length > 1 && (
          <span className="ml-2 text-[11px] opacity-70">
            (+{alertas.length - 1} alerta{alertas.length > 2 ? 's' : ''})
          </span>
        )}
      </span>
      <button
        onClick={() => setHidden(true)}
        className="bg-transparent border-none cursor-pointer text-base opacity-50 hover:opacity-100"
      >×</button>
    </div>
  )
}

// ── Recebimentos chart ────────────────────────────────────────────────────────
function ChartRecebimentos({ data }) {
  const tickFmt = v => v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(0)}K` : String(v)
  const axis = { stroke: T.subtle, style: { fontSize: '10px' } }

  return (
    <div className="bg-white rounded-xl p-5 border" style={{ borderColor: T.border }}>
      <h3 className="text-[12px] font-bold uppercase tracking-[0.5px] m-0 mb-4" style={{ color: T.muted }}>
        Recebimentos Mensais
      </h3>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
          <XAxis dataKey="label" {...axis} />
          <YAxis tickFormatter={tickFmt} {...axis} />
          <Tooltip
            contentStyle={{ borderRadius: 8, border: `1px solid ${T.border}`, fontSize: 11, fontWeight: 600 }}
            formatter={(v) => fmtCompact(v)}
          />
          <Legend wrapperStyle={{ fontSize: 11, fontWeight: 600 }} />
          <Bar dataKey="Boletado" fill={T.teal} radius={[3, 3, 0, 0]} maxBarSize={32} />
          <Bar dataKey="Inadimplência" fill={T.danger} radius={[3, 3, 0, 0]} maxBarSize={32} />
          <Bar dataKey="Recebido" fill={T.success} radius={[3, 3, 0, 0]} maxBarSize={32} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

// ── Inadimplência + Eficiência chart ──────────────────────────────────────────
function ChartInadimplencia({ data, nomeMm12 }) {
  const axis = { stroke: T.subtle, style: { fontSize: '10px' } }
  return (
    <div className="bg-white rounded-xl p-5 border" style={{ borderColor: T.border }}>
      <h3 className="text-[12px] font-bold uppercase tracking-[0.5px] m-0 mb-4" style={{ color: T.muted }}>
        Inadimplência & Eficiência
      </h3>
      <ResponsiveContainer width="100%" height={260}>
        <ComposedChart data={data} margin={{ top: 16, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
          <XAxis dataKey="label" {...axis} />
          <YAxis tickFormatter={v => `${v.toFixed(0)}%`} {...axis} />
          <Tooltip
            contentStyle={{ borderRadius: 8, border: `1px solid ${T.border}`, fontSize: 11, fontWeight: 600 }}
            formatter={(v) => `${(+v).toFixed(2)}%`}
          />
          <Legend wrapperStyle={{ fontSize: 11, fontWeight: 600 }} />
          <Line type="monotone" dataKey="% Mensal" stroke={T.danger} strokeWidth={2} dot={{ r: 3 }} connectNulls />
          <Line type="monotone" dataKey="% Acumulada" stroke={T.violet} strokeWidth={2} dot={{ r: 3 }} connectNulls />
          <Line type="monotone" dataKey="% Eficiência" stroke={T.success} strokeWidth={2} dot={{ r: 3 }} connectNulls />
          <Line type="monotone" dataKey={nomeMm12} stroke={T.teal} strokeWidth={2} strokeDasharray="6 3" dot={false} connectNulls />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

// ── Pivot table with heatmap ──────────────────────────────────────────────────
function HeatmapTable({ dadosPorMes }) {
  const rows = useMemo(() => {
    return (dadosPorMes || [])
      .filter(d => d.tipo_registro === 'historico')
      .map(d => {
        const efic = d.boletado_mensal > 0
          ? ((d.recebido_em_dia_mes + d.recebido_recuperacao) / d.boletado_mensal) * 100
          : null
        return {
          label: formatarData(d.competencia),
          boletado: d.boletado_mensal,
          recebido: d.recebido_total_mes,
          inadimplR: d.inadimplencia_mes,
          inadimplPct: d.pct_inadimplencia_mes,
          inadimplAcum: d.pct_inadimplencia_acumulada,
          efic,
          isHistorico: d.tipo_registro === 'historico',
        }
      })
  }, [dadosPorMes])

  if (rows.length === 0) return null

  // Compute ranges for heatmap
  const ranges = useMemo(() => {
    const vals = (key) => rows.map(r => r[key]).filter(v => v != null)
    return {
      inadimplPct: { min: Math.min(...vals('inadimplPct')), max: Math.max(...vals('inadimplPct')) },
      inadimplAcum: { min: Math.min(...vals('inadimplAcum')), max: Math.max(...vals('inadimplAcum')) },
      efic: { min: Math.min(...vals('efic')), max: Math.max(...vals('efic')) },
    }
  }, [rows])

  const thCls = 'px-3 py-2.5 text-[10px] font-bold uppercase tracking-[0.4px] text-right whitespace-nowrap'
  const tdCls = 'px-3 py-2 text-[11px] font-semibold text-right whitespace-nowrap'

  return (
    <div className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: T.border }}>
      <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: T.border, background: T.surface }}>
        <span className="text-[12px] font-bold uppercase tracking-[0.5px]" style={{ color: T.muted }}>
          Tabela Analítica · Heatmap
        </span>
        <span className="text-[10px]" style={{ color: T.subtle }}>
          {rows.length} meses · células coloridas por intensidade
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr style={{ background: T.surface }}>
              <th className={clsx(thCls, 'text-left sticky left-0 z-10')} style={{ background: T.surface, color: T.muted }}>Mês</th>
              <th className={thCls} style={{ color: T.teal }}>Boletado</th>
              <th className={thCls} style={{ color: T.success }}>Recebido</th>
              <th className={thCls} style={{ color: T.danger }}>Inadimpl. R$</th>
              <th className={thCls} style={{ color: T.danger }}>% Mensal</th>
              <th className={thCls} style={{ color: T.violet }}>% Acumulada</th>
              <th className={thCls} style={{ color: T.success }}>Eficiência</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-slate-100 hover:bg-slate-50/60 transition-colors">
                <td className={clsx(tdCls, 'text-left font-bold sticky left-0 bg-white z-10')} style={{ color: '#334155' }}>
                  {r.label}
                </td>
                <td className={tdCls} style={{ color: T.teal }}>{fmtCompact(r.boletado)}</td>
                <td className={tdCls} style={{ color: T.success }}>{fmtCompact(r.recebido)}</td>
                <td className={tdCls} style={{ color: T.danger }}>{fmtCompact(r.inadimplR)}</td>
                <td
                  className={tdCls}
                  style={{
                    color: inadimColor(r.inadimplPct),
                    background: heatmapBg(r.inadimplPct, ranges.inadimplPct.min, ranges.inadimplPct.max),
                  }}
                >
                  {formatarPercentual(r.inadimplPct)}
                </td>
                <td
                  className={tdCls}
                  style={{
                    color: inadimColor(r.inadimplAcum),
                    background: heatmapBg(r.inadimplAcum, ranges.inadimplAcum.min, ranges.inadimplAcum.max),
                  }}
                >
                  {formatarPercentual(r.inadimplAcum)}
                </td>
                <td
                  className={tdCls}
                  style={{
                    color: eficColor(r.efic),
                    background: r.efic != null ? heatmapBg(r.efic, ranges.efic.min, ranges.efic.max, true) : undefined,
                  }}
                >
                  {r.efic != null ? formatarPercentual(r.efic) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Main Dashboard V5 ─────────────────────────────────────────────────────────
export function DashboardV5({ data }) {
  const {
    dadosFiltrados,
    dadosPorMes,
    dadosPorMesTela,
    metricas,
    filtrosDisponiveis,
    filtros,
    handlers,
  } = data

  // Chart data
  const historico = useMemo(
    () => (dadosPorMesTela || []).filter(d => d.tipo_registro === 'historico'),
    [dadosPorMesTela]
  )

  const chartReceb = useMemo(() => historico.map(d => ({
    label: formatarData(d.competencia),
    Boletado: d.boletado_mensal,
    'Inadimplência': d.inadimplencia_mes,
    Recebido: d.recebido_total_mes,
  })), [historico])

  const nomeMm12 = filtros.tipologias.length > 0
    ? `% MM12 (${filtros.tipologias.length === 1 ? filtros.tipologias[0] : `${filtros.tipologias.length} tip.`})`
    : '% MM12'

  const chartInadimpl = useMemo(() => {
    const base = historico.map(d => {
      const efic = d.boletado_mensal > 0
        ? +((d.recebido_em_dia_mes + d.recebido_recuperacao) / d.boletado_mensal * 100).toFixed(2)
        : null
      return {
        label: formatarData(d.competencia),
        '% Mensal': +d.pct_inadimplencia_mes.toFixed(2),
        '% Acumulada': +d.pct_inadimplencia_acumulada.toFixed(2),
        '% Eficiência': efic,
      }
    })
    // MM12
    return base.map((item, idx) => {
      if (idx < 11) return { ...item, [nomeMm12]: null }
      const janela = base.slice(idx - 11, idx + 1)
      const soma = janela.reduce((acc, i) => acc + (i['% Mensal'] || 0), 0)
      return { ...item, [nomeMm12]: +(soma / 12).toFixed(2) }
    })
  }, [historico, nomeMm12])

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)' }}>
      {/* ── Top bar ──────────────────────────────────────────────────────── */}
      <header
        className="sticky top-0 z-30 backdrop-blur-sm px-8 py-4"
        style={{ background: 'rgba(248,250,252,0.92)', borderBottom: `1px solid ${T.border}` }}
      >
        <div className="max-w-[1440px] mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-[20px] font-extrabold tracking-tight m-0" style={{ color: '#0f172a' }}>
              Portfolio Dashboard
            </h1>
            <p className="text-[12px] m-0 mt-0.5" style={{ color: T.subtle }}>
              Visão executiva · Recebimentos · Inadimplência · Eficiência
            </p>
          </div>
          {metricas?.competenciaUltimo && (
            <div className="text-right">
              <div className="text-[9px] font-bold uppercase tracking-[0.5px]" style={{ color: T.subtle }}>
                Fechamento
              </div>
              <div className="text-[18px] font-extrabold tracking-tight" style={{ color: '#0f172a' }}>
                {formatarData(metricas.competenciaUltimo)}
              </div>
              <div className="text-[10px]" style={{ color: T.subtle }}>
                {metricas.nMeses} {metricas.nMeses === 1 ? 'mês' : 'meses'} de histórico
              </div>
            </div>
          )}
        </div>
      </header>

      <div className="px-8 py-6">
        <div className="max-w-[1440px] mx-auto">

          {/* ── Alerts ─────────────────────────────────────────────────── */}
          <AlertStrip alertas={metricas?.alertas} />

          {/* ── KPI Strip (4 cards, one row, no redundancy) ────────────── */}
          <div className="grid gap-4 mb-6" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
            <KpiCard
              titulo="Vencido Acumulado"
              valor={fmtCompact(metricas?.totalVencido)}
              sub={metricas?.totalBoletadoFuturo ? `A boletar: ${fmtCompact(metricas.totalBoletadoFuturo)}` : null}
              deltaMoM={metricas?.deltaVencido}
              deltaYoY={metricas?.yoyVencido}
              cor={T.teal}
              icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="17" rx="2" stroke={T.teal} strokeWidth="1.8"/><path d="M8 2v4M16 2v4M3 10h18" stroke={T.teal} strokeWidth="1.8" strokeLinecap="round"/></svg>}
            />
            <KpiCard
              titulo="Recebido Acumulado"
              valor={fmtCompact(metricas?.totalRecebido)}
              sub={metricas?.totalRecebidoGross ? `Gross (c/ distratos): ${fmtCompact(metricas.totalRecebidoGross)}` : null}
              deltaMoM={metricas?.deltaRecebido}
              deltaYoY={metricas?.yoyRecebido}
              cor={T.success}
              icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke={T.success} strokeWidth="1.8"/><path d="M9 12l2 2 4-4" stroke={T.success} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>}
            />
            <KpiCard
              titulo="Inadimplência Acumulada"
              valor={metricas?.inadimplenciaAcumulada != null ? formatarPercentual(metricas.inadimplenciaAcumulada) : '—'}
              sub={metricas?.inadimplenciaMediaMensal != null ? `Média mensal: ${formatarPercentual(metricas.inadimplenciaMediaMensal)}` : null}
              deltaMoM={metricas?.deltaInadimplencia}
              deltaYoY={metricas?.yoyInadimplencia}
              invertDelta
              cor={inadimColor(metricas?.inadimplenciaAcumulada ?? 0)}
              icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M12 2L3 7v5c0 5.25 3.9 9.74 9 11 5.1-1.26 9-5.75 9-11V7L12 2z" stroke={inadimColor(metricas?.inadimplenciaAcumulada ?? 0)} strokeWidth="1.8" strokeLinejoin="round"/><path d="M12 8v5" stroke={inadimColor(metricas?.inadimplenciaAcumulada ?? 0)} strokeWidth="2" strokeLinecap="round"/><circle cx="12" cy="16.5" r="1" fill={inadimColor(metricas?.inadimplenciaAcumulada ?? 0)}/></svg>}
            />
            <KpiCard
              titulo="Eficiência de Cobrança"
              valor={metricas?.eficienciaMediaHistorica != null ? formatarPercentual(metricas.eficienciaMediaHistorica) : '—'}
              sub="(Recebido em dia + Recuperação) / Boletado"
              deltaMoM={metricas?.deltaEficiencia}
              deltaYoY={metricas?.yoyEficiencia}
              cor={eficColor(metricas?.eficienciaMediaHistorica)}
              icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M22 12h-4l-3 9L9 3l-3 9H2" stroke={eficColor(metricas?.eficienciaMediaHistorica)} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>}
            />
          </div>

          {/* ── Compact filters ────────────────────────────────────────── */}
          <FilterBar
            filtros={filtros}
            filtrosDisponiveis={filtrosDisponiveis}
            handlers={handlers}
            dadosPorMes={dadosPorMes}
          />

          {/* ── Charts (side by side) ──────────────────────────────────── */}
          <Section label="Tendências" />
          <div className="grid gap-4 mb-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(440px, 1fr))' }}>
            <ChartRecebimentos data={chartReceb} />
            <ChartInadimplencia data={chartInadimpl} nomeMm12={nomeMm12} />
          </div>

          {/* ── Heatmap table ──────────────────────────────────────────── */}
          <Section label="Análise Detalhada" />
          <HeatmapTable dadosPorMes={dadosPorMesTela} />

          <footer className="mt-14 pt-4 border-t text-center text-[11px]" style={{ borderColor: T.border, color: T.subtle }}>
            TG Core · Portfolio Dashboard V5 — React + FastAPI + Databricks
          </footer>
        </div>
      </div>
    </div>
  )
}
