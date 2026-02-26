// src/components/GraficoCarteira.jsx
import {
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LabelList,
} from 'recharts'
import { formatarData, formatarPercentual } from '../utils/dataUtils'

const C = {
  boletado: '#0098AA',
  recebido: '#10b981',
  inadimplR$: '#EF3719',
  inadimplMes: '#EF3719',
  inadimplAcum: '#7C3AED',
  inadimplMM12: '#0f766e',
  efic: '#059669',
}
function fmtR(v) {
  if (v == null || v === 0) return 'R$ 0'
  return 'R$ ' + new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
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
  : v >= 1_000 ? `${(v / 1_000).toFixed(0)}K`
  : String(v)

export function GraficoCarteira({ dadosPorMes, tipologiasSelecionadas = [] }) {
  if (!dadosPorMes || dadosPorMes.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center mt-5">
        <p className="text-slate-500 text-base m-0">
          Sem dados para exibir o grafico
        </p>
      </div>
    )
  }

  const historico = dadosPorMes.filter(d => d.tipo_registro === 'historico')

  const dadosRecebimentos = historico.map(d => ({
    label: formatarData(d.competencia),
    Boletado: d.boletado_mensal,
    Inadimplencia: d.inadimplencia_mes,
    Recebido: d.recebido_total_mes,
  }))

  const dadosInadimplencia = historico.map(d => {
    const efic = d.boletado_mensal > 0
      ? +((d.recebido_em_dia_mes + d.recebido_recuperacao) / d.boletado_mensal * 100).toFixed(2)
      : null

    return {
      label: formatarData(d.competencia),
      '% Mensal': +d.pct_inadimplencia_mes.toFixed(2),
      '% Acumulada': +d.pct_inadimplencia_acumulada.toFixed(2),
      '% Eficiencia': efic,
    }
  })

  const nomeMm12 = tipologiasSelecionadas.length > 0
    ? `% MM12 (${tipologiasSelecionadas.length === 1 ? tipologiasSelecionadas[0] : `${tipologiasSelecionadas.length} tipologias`})`
    : '% MM12 (filtro ativo)'

  const serieMm12 = dadosInadimplencia.map((_, idx) => {
    if (idx < 11) return null
    const janela = dadosInadimplencia.slice(idx - 11, idx + 1)
    const soma = janela.reduce((acc, item) => acc + (item['% Mensal'] || 0), 0)
    return +(soma / 12).toFixed(2)
  })

  const dadosInadimplenciaComMM12 = dadosInadimplencia.map((item, idx) => ({
    ...item,
    [nomeMm12]: serieMm12[idx],
  }))

  const axisStyle = { stroke: '#94a3b8', style: { fontSize: '11px' } }

  return (
    <div className="flex flex-col gap-5 mt-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <h2 className="text-slate-700 text-[15px] font-bold m-0 mb-5 uppercase tracking-[0.5px]">
          Recebimentos Mensais - Historico
        </h2>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={dadosRecebimentos} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="label" {...axisStyle} />
            <YAxis tickFormatter={tickFmt} {...axisStyle} />
            <Tooltip content={<TooltipMoeda />} />
            <Legend wrapperStyle={{ fontSize: '12px', fontWeight: '600' }} />
            <Bar dataKey="Boletado" fill={C.boletado} radius={[3, 3, 0, 0]} maxBarSize={40}>
              <LabelList dataKey="Boletado" position="top" formatter={tickFmt} fontSize={9} fill={C.boletado} />
            </Bar>
            <Bar dataKey="Inadimplencia" fill={C.inadimplR$} radius={[3, 3, 0, 0]} maxBarSize={40}>
              <LabelList dataKey="Inadimplencia" position="top" formatter={tickFmt} fontSize={9} fill={C.inadimplR$} />
            </Bar>
            <Bar dataKey="Recebido" fill={C.recebido} radius={[3, 3, 0, 0]} maxBarSize={40}>
              <LabelList dataKey="Recebido" position="top" formatter={tickFmt} fontSize={9} fill={C.recebido} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <h2 className="text-slate-700 text-[15px] font-bold m-0 mb-5 uppercase tracking-[0.5px]">
          Inadimplencia e Eficiencia - Historico
        </h2>
        <ResponsiveContainer width="100%" height={320}>
          <ComposedChart data={dadosInadimplenciaComMM12} margin={{ top: 24, right: 20, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="label" {...axisStyle} />
            <YAxis tickFormatter={v => `${v.toFixed(0)}%`} {...axisStyle} />
            <Tooltip content={<TooltipPct />} />
            <Legend wrapperStyle={{ fontSize: '12px', fontWeight: '600' }} />
            <Line
              type="monotone"
              dataKey="% Mensal"
              stroke={C.inadimplMes}
              strokeWidth={2.5}
              dot={{ fill: C.inadimplMes, r: 4 }}
              activeDot={{ r: 6 }}
              connectNulls
              label={{ position: 'top', fontSize: 9, fill: C.inadimplMes, fontWeight: '700', formatter: v => `${(+v).toFixed(1)}%` }}
            />
            <Line
              type="monotone"
              dataKey="% Acumulada"
              stroke={C.inadimplAcum}
              strokeWidth={2.5}
              dot={{ fill: C.inadimplAcum, r: 4 }}
              activeDot={{ r: 6 }}
              connectNulls
              label={{ position: 'top', fontSize: 9, fill: C.inadimplAcum, fontWeight: '700', formatter: v => `${(+v).toFixed(1)}%` }}
            />
            <Line
              type="monotone"
              dataKey="% Eficiencia"
              stroke={C.efic}
              strokeWidth={2.5}
              dot={{ fill: C.efic, r: 4 }}
              activeDot={{ r: 6 }}
              connectNulls
              label={{ position: 'top', fontSize: 9, fill: C.efic, fontWeight: '700', formatter: v => `${(+v).toFixed(1)}%` }}
            />
            <Line
              type="monotone"
              dataKey={nomeMm12}
              stroke={C.inadimplMM12}
              strokeWidth={2.5}
              strokeDasharray="6 4"
              dot={false}
              connectNulls
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

