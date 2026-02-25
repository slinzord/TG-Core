// src/components/GraficoCarteira.jsx
import {
  ComposedChart, BarChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ReferenceLine,
} from 'recharts'
import { formatarData, formatarPercentual } from '../utils/dataUtils'

const C = {
  vencido:      '#1A6EE8',
  boletado:     '#0098AA',
  recebido:     '#10b981',
  inadimplMes:  '#EF3719',
  inadimplAcum: '#7C3AED',
  proj:         '#F59E0B',
  efic:         '#059669',
}

function fmtR(v) {
  if (v == null || v === 0) return 'R$ 0'
  return 'R$ ' + new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0, maximumFractionDigits: 0,
  }).format(v)
}

function TooltipMoeda({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border-2 border-slate-700 rounded-lg px-3.5 py-2.5 shadow-lg text-xs">
      <p className="text-slate-700 font-bold m-0 mb-1.5">{label}</p>
      {payload.map((e, i) => e.value != null && (
        <p key={i} className="m-0 my-0.5 font-semibold" style={{ color: e.color }}>
          {e.name}: {fmtR(e.value)}
        </p>
      ))}
    </div>
  )
}

function TooltipPct({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border-2 border-slate-700 rounded-lg px-3.5 py-2.5 shadow-lg text-xs">
      <p className="text-slate-700 font-bold m-0 mb-1.5">{label}</p>
      {payload.map((e, i) => e.value != null && (
        <p key={i} className="m-0 my-0.5 font-semibold" style={{ color: e.color }}>
          {e.name}: {formatarPercentual(e.value)}
        </p>
      ))}
    </div>
  )
}

const tickFmt = v =>
  v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M`
  : v >= 1_000   ? `${(v / 1_000).toFixed(0)}K`
  : String(v)

export function GraficoCarteira({ dadosPorMes }) {
  if (!dadosPorMes || dadosPorMes.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center mt-5">
        <p className="text-slate-500 text-base m-0">
          Sem dados para exibir o gráfico
        </p>
      </div>
    )
  }

  const historico = dadosPorMes.filter(d => d.tipo_registro === 'historico')

  const dadosRecebimentos = historico.map(d => ({
    label:    formatarData(d.competencia),
    Vencido:  d.vencido_mensal,
    Boletado: d.boletado_mensal,
    Recebido: d.recebido_total_mes,
  }))

  const dadosInadimplencia = historico.map(d => {
    const efic = d.boletado_mensal > 0
      ? +((d.recebido_em_dia_mes + d.recebido_recuperacao) / d.boletado_mensal * 100).toFixed(2)
      : null
    return {
      label:          formatarData(d.competencia),
      '% Mensal':     +d.pct_inadimplencia_mes.toFixed(2),
      '% Acumulada':  +d.pct_inadimplencia_acumulada.toFixed(2),
      '% Eficiência': efic,
    }
  })

  const axisStyle = { stroke: '#94a3b8', style: { fontSize: '11px' } }

  return (
    <div className="flex flex-col gap-5 mt-6">

      {/* ── Gráfico 1: Recebimentos mensais ──────────────────────────────── */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <h2 className="text-slate-700 text-[15px] font-bold m-0 mb-5 uppercase tracking-[0.5px]">
          Recebimentos Mensais — Histórico
        </h2>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={dadosRecebimentos} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="label" {...axisStyle} />
            <YAxis tickFormatter={tickFmt} {...axisStyle} />
            <Tooltip content={<TooltipMoeda />} />
            <Legend wrapperStyle={{ fontSize: '12px', fontWeight: '600' }} />
            <Bar dataKey="Vencido"  fill={C.vencido}  radius={[3,3,0,0]} maxBarSize={40} />
            <Bar dataKey="Boletado" fill={C.boletado}  radius={[3,3,0,0]} maxBarSize={40} />
            <Bar dataKey="Recebido" fill={C.recebido}  radius={[3,3,0,0]} maxBarSize={40} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── Gráfico 2: Inadimplência & Eficiência ─────────────────────────── */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <h2 className="text-slate-700 text-[15px] font-bold m-0 mb-5 uppercase tracking-[0.5px]">
          Inadimplência & Eficiência — Histórico
        </h2>
        <ResponsiveContainer width="100%" height={320}>
          <ComposedChart data={dadosInadimplencia} margin={{ top: 24, right: 20, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="label" {...axisStyle} />
            <YAxis tickFormatter={v => `${v.toFixed(0)}%`} {...axisStyle} />
            <Tooltip content={<TooltipPct />} />
            <Legend wrapperStyle={{ fontSize: '12px', fontWeight: '600' }} />
            <ReferenceLine y={5} stroke="#EF3719" strokeDasharray="4 3" label={{ value: '5%', fill: '#EF3719', fontSize: 10 }} />
            <Line
              type="monotone" dataKey="% Mensal"
              stroke={C.inadimplMes} strokeWidth={2.5}
              dot={{ fill: C.inadimplMes, r: 4 }} activeDot={{ r: 6 }}
              connectNulls
              label={{ position: 'top', fontSize: 9, fill: C.inadimplMes, fontWeight: '700', formatter: v => `${(+v).toFixed(1)}%` }}
            />
            <Line
              type="monotone" dataKey="% Acumulada"
              stroke={C.inadimplAcum} strokeWidth={2.5}
              dot={{ fill: C.inadimplAcum, r: 4 }} activeDot={{ r: 6 }}
              connectNulls
              label={{ position: 'top', fontSize: 9, fill: C.inadimplAcum, fontWeight: '700', formatter: v => `${(+v).toFixed(1)}%` }}
            />
            <Line
              type="monotone" dataKey="% Eficiência"
              stroke={C.efic} strokeWidth={2.5}
              dot={{ fill: C.efic, r: 4 }} activeDot={{ r: 6 }}
              connectNulls
              label={{ position: 'top', fontSize: 9, fill: C.efic, fontWeight: '700', formatter: v => `${(+v).toFixed(1)}%` }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

    </div>
  )
}
