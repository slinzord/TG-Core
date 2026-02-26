import { useMemo } from 'react'
import { clsx } from 'clsx'
import { MetricCards } from './MetricCards'
import { GraficoCarteira } from './GraficoCarteira'
import { formatarData, formatarPercentual } from '../utils/dataUtils'

function fmtMoney(v) {
  if (v == null) return '-'
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(0)}K`
  return 'R$ ' + new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(v)
}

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

function FilterChip({ label, onRemove }) {
  return (
    <button
      onClick={onRemove}
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-blue-300 bg-blue-50 text-blue-700 text-[11px] font-semibold"
    >
      <span>{label}</span>
      <span className="text-[10px]">x</span>
    </button>
  )
}

function ImpactFilterList({ title, data, selected, onToggle }) {
  const maxImpact = Math.max(...data.map(d => d.impact || 0), 1)
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
      <p className="text-slate-500 text-[11px] font-bold uppercase tracking-[0.6px] m-0 mb-3">{title}</p>
      <div className="space-y-2">
        {data.slice(0, 8).map(item => {
          const isActive = selected.includes(item.nome)
          const widthPct = Math.max(6, (item.impact / maxImpact) * 100)
          return (
            <button
              key={item.nome}
              onClick={onToggle}
              data-value={item.nome}
              className={clsx(
                'w-full text-left rounded-lg border px-2.5 py-2 transition-colors',
                isActive ? 'border-blue-400 bg-blue-50' : 'border-slate-200 bg-white hover:bg-slate-50'
              )}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[12px] font-semibold text-slate-700">{item.nome}</span>
                <span className="text-[11px] font-bold text-slate-600">{formatarPercentual(item.pct)}</span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: `${widthPct}%` }} />
              </div>
              <div className="mt-1 text-[10px] text-slate-500">Impacto: {fmtMoney(item.impact)}</div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function DashboardV4({ data }) {
  const {
    dadosFiltrados,
    dadosPorMes,
    dadosPorMesTela,
    metricas,
    filtros,
    handlers,
  } = data

  const tipologiaImpacto = useMemo(() => {
    const acc = {}
    dadosFiltrados.forEach(row => {
      const nome = row.tipologia || 'Sem tipologia'
      if (!acc[nome]) acc[nome] = { nome, impact: 0, boletado: 0 }
      acc[nome].impact += row.inadimplencia_mes || 0
      acc[nome].boletado += row.boletado_mensal || 0
    })
    return Object.values(acc)
      .map(r => ({ ...r, pct: r.boletado > 0 ? (r.impact / r.boletado) * 100 : 0 }))
      .sort((a, b) => b.impact - a.impact)
  }, [dadosFiltrados])

  const gestorImpacto = useMemo(() => {
    const acc = {}
    dadosFiltrados.forEach(row => {
      const nome = row.gestor || 'Sem gestor'
      if (!acc[nome]) acc[nome] = { nome, impact: 0, boletado: 0 }
      acc[nome].impact += row.inadimplencia_mes || 0
      acc[nome].boletado += row.boletado_mensal || 0
    })
    return Object.values(acc)
      .map(r => ({ ...r, pct: r.boletado > 0 ? (r.impact / r.boletado) * 100 : 0 }))
      .sort((a, b) => b.impact - a.impact)
  }, [dadosFiltrados])

  const yearKeys = ['2023', '2024', '2025', '2026', '2027']
  const yearAgg = useMemo(() => {
    const acc = {}
    dadosPorMes.forEach(row => {
      const year = row.competencia.slice(0, 4)
      if (!acc[year]) acc[year] = { year, boletado: 0, recebido: 0, inadimplencia: 0 }
      acc[year].boletado += row.boletado_mensal || 0
      acc[year].recebido += row.recebido_total_mes || 0
      acc[year].inadimplencia += row.inadimplencia_mes || 0
    })
    return acc
  }, [dadosPorMes])

  const anosAtivos = filtros.periodos.filter(p => !['todos', '6m', '12m'].includes(p))

  const empreendimentos = useMemo(() => {
    const byEmpreendimento = {}
    dadosFiltrados.forEach(row => {
      const key = row.nome_empreendimento || 'Sem nome'
      if (!byEmpreendimento[key] || row.competencia > byEmpreendimento[key].competencia) {
        byEmpreendimento[key] = row
      }
    })
    return Object.values(byEmpreendimento)
      .map(row => {
        const pctInad = row.boletado_mensal > 0 ? ((row.inadimplencia_mes || 0) / row.boletado_mensal) * 100 : 0
        return {
          nome: row.nome_empreendimento || 'Sem nome',
          gestor: row.gestor || '-',
          tipologia: row.tipologia || '-',
          competencia: row.competencia,
          inad: row.inadimplencia_mes || 0,
          pctInad,
          efic: row.boletado_mensal > 0 ? (((row.recebido_em_dia_mes || 0) + (row.recebido_recuperacao || 0)) / row.boletado_mensal) * 100 : 0,
        }
      })
      .sort((a, b) => b.inad - a.inad)
      .slice(0, 20)
  }, [dadosFiltrados])

  const handleTipologiaToggle = (e) => {
    const val = e.currentTarget.dataset.value
    const multi = e.ctrlKey || e.metaKey
    handlers.toggleTipologia(val, multi)
  }

  const handleGestorToggle = (e) => {
    const val = e.currentTarget.dataset.value
    const multi = e.ctrlKey || e.metaKey
    handlers.toggleGestor(val, multi)
  }

  const handleAnoToggle = (e, ano) => {
    const multi = e.ctrlKey || e.metaKey
    handlers.togglePeriodo(ano, multi)
  }

  return (
    <div className="text-slate-900 px-8 py-9">
      <div className="max-w-[1600px] mx-auto">
        <header className="mb-6 sticky top-0 z-20 bg-slate-50/95 backdrop-blur-sm py-2">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-[22px] font-bold m-0 mb-1 text-slate-900 tracking-tight">Portfolio Gestores · UX v4</h1>
              <p className="text-slate-500 text-[13px] m-0">Macro {'>'} causa {'>'} tendencia {'>'} acao</p>
            </div>
            {metricas?.competenciaUltimo && (
              <div className="px-4 py-2 bg-slate-100 rounded-lg border border-slate-200 text-right shrink-0">
                <div className="text-slate-400 text-[9px] font-bold uppercase tracking-[0.6px]">
                  Fechamento · {metricas.nMeses} {metricas.nMeses === 1 ? 'mes' : 'meses'}
                </div>
                <div className="text-slate-900 text-lg font-extrabold tracking-tight">
                  {formatarData(metricas.competenciaUltimo)}
                </div>
              </div>
            )}
          </div>
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            {filtros.tipologias.map(v => (
              <FilterChip key={`t-${v}`} label={`Tipologia: ${v}`} onRemove={() => handlers.toggleTipologia(v, true)} />
            ))}
            {filtros.gestores.map(v => (
              <FilterChip key={`g-${v}`} label={`Gestor: ${v}`} onRemove={() => handlers.toggleGestor(v, true)} />
            ))}
            {anosAtivos.map(v => (
              <FilterChip key={`a-${v}`} label={`Ano: ${v}`} onRemove={() => handlers.togglePeriodo(v, true)} />
            ))}
            <button
              onClick={handlers.limparFiltros}
              className="ml-auto px-3 py-1 rounded-lg text-[11px] font-semibold border border-slate-300 text-slate-700 bg-white hover:bg-slate-50"
            >
              Limpar tudo
            </button>
          </div>
        </header>

        <SectionLabel label="Saude do Portfolio" />
        <MetricCards metricas={metricas} />

        <SectionLabel label="Diagnostico Por Fatores" />
        <div className="grid gap-4 mb-5" style={{ gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)' }}>
          <ImpactFilterList
            title="Tipologias (clique para filtrar)"
            data={tipologiaImpacto}
            selected={filtros.tipologias}
            onToggle={handleTipologiaToggle}
          />
          <ImpactFilterList
            title="Gestores (clique para filtrar)"
            data={gestorImpacto}
            selected={filtros.gestores}
            onToggle={handleGestorToggle}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm mb-6">
          <div className="flex items-center gap-2 mb-3">
            <p className="text-slate-500 text-[11px] font-bold uppercase tracking-[0.6px] m-0">Periodo anual (filtro)</p>
            <span className="text-[10px] text-slate-400">Ctrl/Cmd + clique para multi</span>
          </div>
          <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
            {yearKeys.map(year => {
              const d = yearAgg[year] || { boletado: 0, recebido: 0, inadimplencia: 0 }
              const active = anosAtivos.includes(year)
              return (
                <button
                  key={year}
                  onClick={(e) => handleAnoToggle(e, year)}
                  className={clsx(
                    'rounded-lg border px-2.5 py-2 text-left',
                    active ? 'border-blue-400 bg-blue-50' : 'border-slate-200 bg-white hover:bg-slate-50'
                  )}
                >
                  <div className="text-[12px] font-bold text-slate-700">{year}</div>
                  <div className="text-[10px] text-slate-500 mt-1">Boletado: {fmtMoney(d.boletado)}</div>
                  <div className="text-[10px] text-slate-500">Recebido: {fmtMoney(d.recebido)}</div>
                </button>
              )
            })}
          </div>
        </div>

        <SectionLabel label="Tendencia" />
        <GraficoCarteira dadosPorMes={dadosPorMesTela} tipologiasSelecionadas={filtros.tipologias} />

        <SectionLabel label="Empreendimentos Priorizados" />
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-auto">
          <table className="w-full border-collapse">
            <thead className="bg-slate-50">
              <tr>
                <th className="text-left text-[11px] font-bold uppercase tracking-[0.5px] text-slate-500 px-3 py-2">Empreendimento</th>
                <th className="text-left text-[11px] font-bold uppercase tracking-[0.5px] text-slate-500 px-3 py-2">Gestor</th>
                <th className="text-left text-[11px] font-bold uppercase tracking-[0.5px] text-slate-500 px-3 py-2">Tipologia</th>
                <th className="text-right text-[11px] font-bold uppercase tracking-[0.5px] text-slate-500 px-3 py-2">Inadimplencia</th>
                <th className="text-right text-[11px] font-bold uppercase tracking-[0.5px] text-slate-500 px-3 py-2">Inadimplencia %</th>
                <th className="text-right text-[11px] font-bold uppercase tracking-[0.5px] text-slate-500 px-3 py-2">Eficiencia</th>
                <th className="text-right text-[11px] font-bold uppercase tracking-[0.5px] text-slate-500 px-3 py-2">Competencia</th>
              </tr>
            </thead>
            <tbody>
              {empreendimentos.map((row, idx) => (
                <tr key={row.nome} className={clsx(idx % 2 === 0 ? 'bg-white' : 'bg-blue-50/40', 'hover:bg-blue-50')}>
                  <td className="px-3 py-2 text-[12px] font-semibold text-slate-700">{row.nome}</td>
                  <td className="px-3 py-2 text-[12px] text-slate-600">{row.gestor}</td>
                  <td className="px-3 py-2 text-[12px] text-slate-600">{row.tipologia}</td>
                  <td className="px-3 py-2 text-[12px] text-right font-semibold text-rose-600">{fmtMoney(row.inad)}</td>
                  <td className="px-3 py-2 text-[12px] text-right text-slate-700">{formatarPercentual(row.pctInad)}</td>
                  <td className="px-3 py-2 text-[12px] text-right text-slate-700">{formatarPercentual(row.efic)}</td>
                  <td className="px-3 py-2 text-[12px] text-right text-slate-500">{formatarData(row.competencia)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
