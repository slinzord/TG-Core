import { useEffect, useMemo } from 'react'
import {
  BarChart,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LabelList,
} from 'recharts'
import { MetricCards } from './MetricCards'
import { formatarData, formatarPercentual } from '../utils/dataUtils'

const BRAND = {
  blueDeep: '#002055',
  blueRoyal: '#1A3EB5',
  blueOcean: '#1A6EE8',
  aqua: '#0FE4F5',
  grid: '#D9E4F7',
  text: '#0F2D5E',
}

const GESTOR_SCALE = ['#002055', '#0A316A', '#134278', '#1D5386', '#276495', '#3175A3', '#3B86B2', '#4698C0', '#52A9CF', '#5EBCDD']

function SectionLabel({ label }) {
  return (
    <div className="flex items-center gap-2.5 mb-3">
      <span className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.8px] whitespace-nowrap">
        {label}
      </span>
      <div className="flex-1 h-px bg-slate-200" />
    </div>
  )
}

function normalizeText(value) {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function formatarMoeda(valor) {
  if (valor == null) return '-'
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(valor)
}

function asPct(v) {
  if (v == null || Number.isNaN(v)) return 0
  return Math.abs(v) <= 1.5 ? v * 100 : v
}

function tipologiaOf(r) {
  return r?.vertical || r?.tipologia || '-'
}

function media(values) {
  return values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0
}

function TipologiaBarShape(props) {
  const { x, y, width, height, payload } = props
  const value = payload?.percentual || 0
  const marker = payload?.media || 0
  const ratio = value > 0 ? Math.min(1, marker / value) : 0
  const markerY = y + height * (1 - ratio)
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={7}
        ry={7}
        fill={payload?.cor}
        fillOpacity={payload?.ativo ? 1 : 0.45}
        stroke={payload?.ativo ? BRAND.text : 'transparent'}
        strokeWidth={payload?.ativo ? 1.1 : 0}
      />
      {value > 0 && (
        <line
          x1={x + 4}
          x2={x + width - 4}
          y1={Math.max(y + 2, Math.min(y + height - 2, markerY))}
          y2={Math.max(y + 2, Math.min(y + height - 2, markerY))}
          stroke="#ffffff"
          strokeWidth={1.5}
          strokeOpacity={0.95}
        />
      )}
    </g>
  )
}

function GestorBarShape(props) {
  const { x, y, width, height, payload } = props
  const value = payload?.percentual || 0
  const marker = payload?.media || 0
  const ratio = value > 0 ? Math.min(1, marker / value) : 0
  const markerX = x + width * ratio
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={7}
        ry={7}
        fill={payload?.corEscala}
        fillOpacity={payload?.ativo ? 1 : 0.55}
        stroke={payload?.ativo ? BRAND.text : 'transparent'}
        strokeWidth={payload?.ativo ? 1.1 : 0}
      />
      {value > 0 && (
        <line
          x1={Math.max(x + 2, Math.min(x + width - 2, markerX))}
          x2={Math.max(x + 2, Math.min(x + width - 2, markerX))}
          y1={y + 2}
          y2={y + height - 2}
          stroke="#ffffff"
          strokeWidth={1.5}
          strokeOpacity={0.95}
        />
      )}
    </g>
  )
}

export function Dashboard({ data }) {
  const { dadosBrutos, dadosEstruturaisBrutos, metricas, handlers, filtros } = data

  useEffect(() => {
    handlers.limparFiltros()
  }, [handlers])

  const estruturalBase = useMemo(() => {
    return (dadosEstruturaisBrutos || []).filter((r) => {
      if (!r.competencia) return false
      if (filtros.tipologias.length && !filtros.tipologias.includes(tipologiaOf(r))) return false
      if (filtros.gestores.length && !filtros.gestores.includes(r.gestor)) return false
      if (filtros.clusters.length && !filtros.clusters.includes(r.cluster)) return false
      if (filtros.empreendimentos.length && !filtros.empreendimentos.includes(r.nome_empreendimento)) return false
      return true
    })
  }, [dadosEstruturaisBrutos, filtros.tipologias, filtros.gestores, filtros.clusters, filtros.empreendimentos])

  const tipologiaRows = useMemo(() => {
    return (dadosEstruturaisBrutos || []).filter((r) => {
      if (!r.competencia) return false
      if (filtros.gestores.length && !filtros.gestores.includes(r.gestor)) return false
      if (filtros.clusters.length && !filtros.clusters.includes(r.cluster)) return false
      if (filtros.empreendimentos.length && !filtros.empreendimentos.includes(r.nome_empreendimento)) return false
      return true
    })
  }, [dadosEstruturaisBrutos, filtros.gestores, filtros.clusters, filtros.empreendimentos])

  const gestorRows = useMemo(() => {
    return (dadosEstruturaisBrutos || []).filter((r) => {
      if (!r.competencia) return false
      if (filtros.tipologias.length && !filtros.tipologias.includes(tipologiaOf(r))) return false
      if (filtros.clusters.length && !filtros.clusters.includes(r.cluster)) return false
      if (filtros.empreendimentos.length && !filtros.empreendimentos.includes(r.nome_empreendimento)) return false
      return true
    })
  }, [dadosEstruturaisBrutos, filtros.tipologias, filtros.clusters, filtros.empreendimentos])

  const snapshotTipologiaBase = useMemo(() => {
    if (!tipologiaRows.length) return []
    const comp = [...new Set(tipologiaRows.map((r) => r.competencia))].sort().at(-1)
    return tipologiaRows.filter((r) => r.competencia === comp)
  }, [tipologiaRows])

  const snapshotGestorBase = useMemo(() => {
    if (!gestorRows.length) return []
    const comp = [...new Set(gestorRows.map((r) => r.competencia))].sort().at(-1)
    return gestorRows.filter((r) => r.competencia === comp)
  }, [gestorRows])

  const mediaTipologia = useMemo(() => {
    const seed = { Todos: [], 'Incorporação': [], Condomínio: [], Loteamento: [] }
    tipologiaRows.forEach((r) => {
      const v = asPct(r.pct_inadimplencia_mes ?? r.media_u12m_empreendimento_pond ?? r.pct_inadimplencia_acumulada)
      const t = normalizeText(tipologiaOf(r))
      seed.Todos.push(v)
      if (t.includes('incorporacao')) seed['Incorporação'].push(v)
      if (t.includes('condominio')) seed['Condomínio'].push(v)
      if (t.includes('loteamento')) seed.Loteamento.push(v)
    })
    return {
      Todos: media(seed.Todos),
      'Incorporação': media(seed['Incorporação']),
      Condomínio: media(seed['Condomínio']),
      Loteamento: media(seed.Loteamento),
    }
  }, [tipologiaRows])

  const tipologiaChartData = useMemo(() => {
    const seed = {
      Todos: { label: 'Todos', values: [], cor: BRAND.blueDeep },
      'Incorporação': { label: 'Incorporação', values: [], cor: BRAND.blueRoyal },
      Condomínio: { label: 'Condomínio', values: [], cor: BRAND.blueOcean },
      Loteamento: { label: 'Loteamento', values: [], cor: BRAND.aqua },
    }
    snapshotTipologiaBase.forEach((r) => {
      const v = asPct(r.pct_inadimplencia_mes ?? r.media_u12m_empreendimento_pond ?? r.pct_inadimplencia_acumulada)
      const t = normalizeText(tipologiaOf(r))
      seed.Todos.values.push(v)
      if (t.includes('incorporacao')) seed['Incorporação'].values.push(v)
      if (t.includes('condominio')) seed.Condomínio.values.push(v)
      if (t.includes('loteamento')) seed.Loteamento.values.push(v)
    })
    return Object.values(seed).map((s) => ({
      label: s.label,
      cor: s.cor,
      percentual: media(s.values),
      media: mediaTipologia[s.label] || 0,
      ativo: s.label === 'Todos' ? filtros.tipologias.length === 0 : filtros.tipologias.includes(s.label),
    }))
  }, [snapshotTipologiaBase, mediaTipologia, filtros.tipologias])

  const gestorChartData = useMemo(() => {
    const acc = {}
    snapshotGestorBase.forEach((r) => {
      const g = r.gestor || 'Sem gestor'
      if (!acc[g]) acc[g] = []
      acc[g].push(asPct(r.pct_inadimplencia_mes ?? r.media_u12m_empreendimento_pond ?? r.pct_inadimplencia_acumulada))
    })
    const hist = {}
    gestorRows.forEach((r) => {
      const g = r.gestor || 'Sem gestor'
      if (!hist[g]) hist[g] = []
      hist[g].push(asPct(r.pct_inadimplencia_mes ?? r.media_u12m_empreendimento_pond ?? r.pct_inadimplencia_acumulada))
    })
    return Object.entries(acc)
      .map(([gestor, vals]) => ({
        gestor,
        percentual: media(vals),
        media: media(hist[gestor] || []),
        ativo: filtros.gestores.includes(gestor),
      }))
      .sort((a, b) => b.percentual - a.percentual)
      .slice(0, 10)
      .map((r, i) => ({ ...r, corEscala: GESTOR_SCALE[Math.min(i, GESTOR_SCALE.length - 1)] }))
  }, [snapshotGestorBase, gestorRows, filtros.gestores])

  const empreendimentosRows = useMemo(() => {
    const byEmp = {}
    estruturalBase.forEach((r) => {
      const k = r.nome_empreendimento || 'Sem empreendimento'
      if (!byEmp[k]) byEmp[k] = []
      byEmp[k].push(r)
    })
    return Object.entries(byEmp)
      .map(([nome, rows]) => {
        const ord = [...rows].sort((a, b) => (a.competencia < b.competencia ? -1 : 1))
        const ult = ord[ord.length - 1]
        const u12 = ord.slice(-12)
        return {
          nome,
          tipologia: tipologiaOf(ult),
          gestor: ult?.gestor || '-',
          mediaU12m: media(u12.map((r) => asPct(r.media_u12m_empreendimento_pond ?? r.pct_inadimplencia_mes))),
          atual: asPct(ult?.pct_inadimplencia_mes ?? ult?.media_u12m_empreendimento_pond ?? ult?.pct_inadimplencia_acumulada),
          tendencia: ult?.tendencia || '-',
          ranking: ult?.ranking_vertical ?? null,
        }
      })
      .sort((a, b) => b.mediaU12m - a.mediaU12m)
  }, [estruturalBase])

  // Mantém CAGR de vencimento pela base mensal (carteira)
  const baseCagr = useMemo(() => {
    return (dadosBrutos || []).filter((r) => {
      if (!r?.competencia) return false
      if (filtros.tipologias.length && !filtros.tipologias.includes(r.tipologia)) return false
      if (filtros.gestores.length && !filtros.gestores.includes(r.gestor)) return false
      if (filtros.clusters.length && !filtros.clusters.includes(r.cluster)) return false
      if (filtros.empreendimentos.length && !filtros.empreendimentos.includes(r.nome_empreendimento)) return false
      return true
    })
  }, [dadosBrutos, filtros.tipologias, filtros.gestores, filtros.clusters, filtros.empreendimentos])

  const cagrRows = useMemo(() => {
    const years = [2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030]
    const byComp = {}
    baseCagr.forEach((r) => {
      if (!byComp[r.competencia]) byComp[r.competencia] = 0
      byComp[r.competencia] += r.vencimento_acumulado || 0
    })
    const comps = Object.keys(byComp).sort()
    const yearToValue = {}
    years.forEach((y) => {
      const compsAno = comps.filter((c) => Number(c.slice(0, 4)) === y)
      yearToValue[y] = compsAno.length ? byComp[compsAno[compsAno.length - 1]] : null
    })
    const rows = years.map((year) => ({ year, valor: yearToValue[year] }))
    const pontos = rows.map((r, i) => ({ i, v: r.valor })).filter((p) => p.v != null)
    if (pontos.length < 2) return rows.map((r) => ({ ...r, tendencia_valor: r.valor }))
    const n = pontos.length
    const sumX = pontos.reduce((s, p) => s + p.i, 0)
    const sumY = pontos.reduce((s, p) => s + p.v, 0)
    const sumXY = pontos.reduce((s, p) => s + p.i * p.v, 0)
    const sumXX = pontos.reduce((s, p) => s + p.i * p.i, 0)
    const den = n * sumXX - sumX * sumX
    const b = den === 0 ? 0 : (n * sumXY - sumX * sumY) / den
    const a = (sumY - b * sumX) / n
    return rows.map((r, i) => ({ ...r, tendencia_valor: a + b * i }))
  }, [baseCagr])

  const handleTipologiaClick = (row) => {
    if (!row) return
    if (row.label === 'Todos') return handlers.toggleTipologia(null, false)
    handlers.toggleTipologia(row.label, false)
  }

  const handleGestorClick = (row) => {
    if (!row?.gestor) return
    handlers.toggleGestor(row.gestor, false)
  }

  return (
    <div className="text-slate-900 px-8 py-9">
      <div className="max-w-[1600px] mx-auto">
        <header className="mb-7">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-[22px] font-bold m-0 mb-1 text-slate-900 tracking-tight">Resumo Carteira</h1>
              <p className="text-slate-500 text-[13px] m-0">Visão executiva da carteira e inadimplência</p>
            </div>
            {metricas?.competenciaUltimo && (
              <div className="px-4 py-2 bg-slate-100 rounded-lg border border-slate-200 text-right shrink-0">
                <div className="text-slate-400 text-[9px] font-bold uppercase tracking-[0.6px]">Fechamento</div>
                <div className="text-slate-900 text-lg font-extrabold tracking-tight">{formatarData(metricas.competenciaUltimo)}</div>
              </div>
            )}
          </div>
        </header>

        <SectionLabel label="Indicadores Estruturais" />
        <MetricCards metricas={metricas} />

        <SectionLabel label="Diagnóstico de Inadimplência (tb_ranking_inadimplencia)" />
        <div className="grid gap-4" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)' }}>
          <div className="bg-gradient-to-b from-white to-[#F6FAFF] border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <p className="text-slate-500 text-[11px] font-bold uppercase tracking-[0.6px] m-0">Inadimplência atual por tipologia</p>
              <span className="text-[10px] text-slate-400">Clique na coluna para filtrar</span>
            </div>
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={tipologiaChartData} margin={{ top: 10, right: 10, left: 8, bottom: 4 }}>
                  <CartesianGrid stroke={BRAND.grid} strokeDasharray="2 4" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: BRAND.text, fontSize: 11, fontWeight: 700 }} axisLine={false} tickLine={false} />
                  <YAxis hide />
                  <Tooltip formatter={(v) => [formatarPercentual(v), 'Inadimplência atual']} contentStyle={{ borderRadius: 10, borderColor: '#B8CCF1' }} />
                  <Bar dataKey="percentual" radius={[7, 7, 0, 0]} isAnimationActive={false} onClick={handleTipologiaClick} cursor="pointer" shape={<TipologiaBarShape />}>
                    <LabelList dataKey="percentual" position="top" fill={BRAND.text} fontSize={11} fontWeight={700} formatter={(v) => formatarPercentual(v)} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-gradient-to-b from-white to-[#F6FAFF] border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <p className="text-slate-500 text-[11px] font-bold uppercase tracking-[0.6px] m-0">Gestores por inadimplência atual</p>
              <span className="text-[10px] text-slate-400">Clique na barra para filtrar</span>
            </div>
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={gestorChartData} layout="vertical" margin={{ top: 10, right: 36, left: 8, bottom: 4 }}>
                  <CartesianGrid stroke={BRAND.grid} strokeDasharray="2 4" horizontal={false} />
                  <XAxis hide type="number" />
                  <YAxis type="category" dataKey="gestor" width={170} tick={{ fill: BRAND.text, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v) => [formatarPercentual(v), 'Inadimplência atual']} contentStyle={{ borderRadius: 10, borderColor: '#B8CCF1' }} />
                  <Bar dataKey="percentual" radius={[0, 7, 7, 0]} isAnimationActive={false} onClick={handleGestorClick} cursor="pointer" shape={<GestorBarShape />}>
                    <LabelList dataKey="percentual" position="right" fill={BRAND.text} fontSize={11} fontWeight={700} formatter={(v) => formatarPercentual(v)} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="mt-5 bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <p className="text-slate-500 text-[11px] font-bold uppercase tracking-[0.6px] m-0">Empreendimentos no filtro atual (tb_ranking_inadimplencia)</p>
            <span className="text-[10px] text-slate-400">{empreendimentosRows.length} itens</span>
          </div>
          <div className="max-h-[260px] overflow-auto border border-slate-200 rounded-lg">
            <table className="w-full border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px]">Empreendimento</th>
                  <th className="text-left px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px]">Tipologia</th>
                  <th className="text-left px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px]">Gestor</th>
                  <th className="text-right px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px]">Inadimplência U12M</th>
                  <th className="text-right px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px]">Inadimplência Atual</th>
                  <th className="text-right px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px]">Tendência</th>
                  <th className="text-right px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px]">Ranking</th>
                </tr>
              </thead>
              <tbody>
                {empreendimentosRows.map((row, idx) => (
                  <tr key={row.nome} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                    <td className="px-3 py-2 text-[12px] font-semibold text-slate-700">{row.nome}</td>
                    <td className="px-3 py-2 text-[12px] text-slate-600">{row.tipologia}</td>
                    <td className="px-3 py-2 text-[12px] text-slate-600">{row.gestor}</td>
                    <td className="px-3 py-2 text-[12px] text-right text-slate-700">{formatarPercentual(row.mediaU12m)}</td>
                    <td className="px-3 py-2 text-[12px] text-right text-slate-700">{formatarPercentual(row.atual)}</td>
                    <td className="px-3 py-2 text-[12px] text-right text-slate-700">{row.tendencia}</td>
                    <td className="px-3 py-2 text-[12px] text-right font-semibold text-slate-700">{row.ranking ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-5 bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <p className="text-slate-500 text-[11px] font-bold uppercase tracking-[0.6px] m-0">CAGR do vencimento acumulado (2023 a 2030)</p>
            <span className="text-[10px] text-slate-400">Barras anuais + tendência</span>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={cagrRows} margin={{ top: 10, right: 12, left: 8, bottom: 8 }}>
                <CartesianGrid stroke={BRAND.grid} strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="year" tick={{ fill: BRAND.text, fontSize: 11, fontWeight: 700 }} axisLine={false} tickLine={false} />
                <YAxis hide />
                <Tooltip
                  formatter={(value, name) => {
                    if (name === 'tendencia_valor') return [formatarMoeda(value), 'Tendência']
                    if (name === 'valor') return [formatarMoeda(value), 'Vencimento acumulado']
                    return [value, name]
                  }}
                  labelFormatter={(label) => `Ano ${label}`}
                  contentStyle={{ borderRadius: 10, borderColor: '#B8CCF1' }}
                />
                <Bar dataKey="valor" name="valor" fill={BRAND.blueOcean} radius={[6, 6, 0, 0]} maxBarSize={48} />
                <Line type="monotone" dataKey="tendencia_valor" name="tendencia_valor" stroke={BRAND.blueDeep} strokeWidth={1.4} strokeDasharray="4 4" dot={false} activeDot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  )
}
