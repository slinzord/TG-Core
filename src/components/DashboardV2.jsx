import { useState } from 'react'
import { clsx } from 'clsx'
import { MetricCards } from './MetricCards'
import { FilterBar } from './FilterBar'
import { DataTablePivot } from './DataTablePivot'
import { GraficoCarteira } from './GraficoCarteira'
import { formatarData, formatarPercentual } from '../utils/dataUtils'

function fmtRK(v) {
  if (v == null) return '-'
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(0)}K`
  return 'R$ ' + new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(v)
}

function eficCor(v) {
  if (v == null) return '#64748b'
  if (v >= 95) return '#065f46'
  if (v >= 85) return '#10b981'
  if (v >= 75) return '#f59e0b'
  return '#ef4444'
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

function AlertPanel({ alertas }) {
  const [fechados, setFechados] = useState([])
  if (!alertas || alertas.length === 0) return null
  if (alertas.filter((_, i) => !fechados.includes(i)).length === 0) return null

  return (
    <div className="flex flex-col gap-2 mb-6">
      {alertas.map((alerta, i) => {
        if (fechados.includes(i)) return null
        const isDanger = alerta.tipo === 'danger'
        return (
          <div
            key={i}
            className={clsx(
              'flex justify-between items-start gap-3 px-4 py-3 rounded-lg border-2 border-l-[6px]',
              isDanger
                ? 'bg-red-50 border-red-400 text-red-800'
                : 'bg-amber-50 border-amber-400 text-amber-800'
            )}
          >
            <p className="m-0 text-[13px] font-semibold">
              {isDanger ? '🔴' : '⚠️'} {alerta.msg}
            </p>
            <button
              onClick={() => setFechados(prev => [...prev, i])}
              className="bg-transparent border-none cursor-pointer text-base p-0 leading-none shrink-0 opacity-60 hover:opacity-100"
            >
              ×
            </button>
          </div>
        )
      })}
    </div>
  )
}

function PeriodoCards({ dadosPorMesTela, periodos }) {
  const hist = dadosPorMesTela.filter(m => m.tipo_registro === 'historico')
  const todos = dadosPorMesTela

  if (hist.length === 0) return null

  const bolTotal = todos.reduce((s, m) => s + (m.boletado_mensal || 0), 0)
  const bolMedia = todos.length > 0 ? bolTotal / todos.length : null
  const recTotal = todos.reduce((s, m) => s + (m.recebido_total_mes || 0), 0)
  const recMedia = todos.length > 0 ? recTotal / todos.length : null
  const sumBol = hist.reduce((s, m) => s + (m.boletado_mensal || 0), 0)
  const sumRec = hist.reduce((s, m) => s + ((m.recebido_em_dia_mes || 0) + (m.recebido_recuperacao || 0)), 0)
  const efic = sumBol > 0 ? (sumRec / sumBol) * 100 : null
  const inadimplMes = hist.length > 0 ? hist.reduce((s, m) => s + (m.pct_inadimplencia_mes || 0), 0) / hist.length : null
  const inadimplAcum = hist.length > 0 ? hist.reduce((s, m) => s + (m.pct_inadimplencia_acumulada || 0), 0) / hist.length : null

  const periodoLabel = periodos.includes('todos')
    ? 'todos os meses'
    : periodos.includes('6m') ? 'últ. 6 meses'
    : periodos.includes('12m') ? 'últ. 12 meses'
    : periodos.join(' + ')

  const inadimplCor = (inadimplMes ?? 0) > 10 ? '#ef4444' : (inadimplMes ?? 0) > 5 ? '#f59e0b' : '#10b981'
  const nTodosLabel = `${todos.length} ${todos.length === 1 ? 'mês' : 'meses'}`
  const nHistLabel = `${hist.length} ${hist.length === 1 ? 'mês hist.' : 'meses hist.'}`
  const cardBase = 'bg-white rounded-xl px-4 py-3.5 shadow-sm border'

  return (
    <div className="mb-5">
      <SectionLabel label="Performance do Período Selecionado" />
      <div className="grid gap-3 mb-1.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        <div className={clsx(cardBase, 'border-blue-200')}>
          <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.5px] m-0 mb-2">
            Boletado · {periodoLabel}
          </p>
          <div className="flex gap-4 items-end">
            <div>
              <span className="block text-slate-400 text-[8px] font-bold uppercase tracking-[0.5px] mb-px">TOTAL</span>
              <span className="text-blue-600 text-[22px] font-extrabold tracking-tight leading-none">
                {fmtRK(bolTotal)}
              </span>
            </div>
            <div>
              <span className="block text-slate-400 text-[8px] font-bold uppercase tracking-[0.5px] mb-px">MÉDIA</span>
              <span className="text-blue-600 text-base font-bold">
                {fmtRK(bolMedia)}<span className="text-[9px] text-slate-400 ml-0.5">/mês</span>
              </span>
            </div>
          </div>
          <p className="text-slate-400 text-[9px] mt-1.5 m-0">{nTodosLabel}</p>
        </div>

        <div className={clsx(cardBase, 'border-emerald-200')}>
          <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.5px] m-0 mb-2">
            Recebido Total · {periodoLabel}
          </p>
          <div className="flex gap-4 items-end">
            <div>
              <span className="block text-slate-400 text-[8px] font-bold uppercase tracking-[0.5px] mb-px">TOTAL</span>
              <span className="text-emerald-500 text-[22px] font-extrabold tracking-tight leading-none">
                {fmtRK(recTotal)}
              </span>
            </div>
            <div>
              <span className="block text-slate-400 text-[8px] font-bold uppercase tracking-[0.5px] mb-px">MÉDIA</span>
              <span className="text-emerald-500 text-base font-bold">
                {fmtRK(recMedia)}<span className="text-[9px] text-slate-400 ml-0.5">/mês</span>
              </span>
            </div>
          </div>
          <p className="text-slate-400 text-[9px] mt-1.5 m-0">{nTodosLabel}</p>
        </div>

        <div className={clsx(cardBase, 'border-slate-200')} style={{ borderColor: inadimplCor + '55' }}>
          <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.5px] m-0 mb-2">
            Inadimplência · {periodoLabel}
          </p>
          <div className="flex gap-4 items-end">
            <div>
              <span className="block text-slate-400 text-[8px] font-bold uppercase tracking-[0.5px] mb-px">MÉD. MENSAL</span>
              <span className="text-[22px] font-extrabold tracking-tight leading-none" style={{ color: inadimplCor }}>
                {inadimplMes != null ? formatarPercentual(inadimplMes) : '-'}
              </span>
            </div>
            <div>
              <span className="block text-slate-400 text-[8px] font-bold uppercase tracking-[0.5px] mb-px">MÉD. ACUMULADA</span>
              <span className="text-base font-bold" style={{ color: inadimplCor }}>
                {inadimplAcum != null ? formatarPercentual(inadimplAcum) : '-'}
              </span>
            </div>
          </div>
          <p className="text-slate-400 text-[9px] mt-1.5 m-0">{nHistLabel}</p>
        </div>

        <div className={clsx(cardBase, 'border-slate-200')} style={{ borderColor: eficCor(efic) + '55' }}>
          <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.5px] m-0 mb-2">
            Eficiência de Cobrança · {periodoLabel}
          </p>
          <span className="text-[22px] font-extrabold tracking-tight leading-none" style={{ color: eficCor(efic) }}>
            {efic != null ? formatarPercentual(efic) : '-'}
          </span>
          <p className="text-slate-400 text-[9px] mt-1.5 m-0">
            (Recebido em dia + Recuperação) / Boletado · {nHistLabel}
          </p>
        </div>
      </div>
    </div>
  )
}

export function DashboardV2({ data }) {
  const [showTable, setShowTable] = useState(false)
  const {
    dadosPorMes,
    dadosPorMesTela,
    dadosEstatisticasFiltrados,
    dimensoesAtivas,
    metricas,
    filtrosDisponiveis,
    filtros,
    handlers,
  } = data

  return (
    <div className="text-slate-900 px-8 py-9">
      <div className="max-w-[1600px] mx-auto">
        <header className="mb-7">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-[22px] font-bold m-0 mb-1 text-slate-900 tracking-tight">
                Dashboard Financeiro · UX v2
              </h1>
              <p className="text-slate-500 text-[13px] m-0">
                Fluxo executivo primeiro, análise detalhada sob demanda
              </p>
            </div>
            {metricas?.competenciaUltimo && (
              <div className="px-4 py-2 bg-slate-100 rounded-lg border border-slate-200 text-right shrink-0">
                <div className="text-slate-400 text-[9px] font-bold uppercase tracking-[0.6px]">
                  Fechamento · {metricas.nMeses} {metricas.nMeses === 1 ? 'mês' : 'meses'}
                </div>
                <div className="text-slate-900 text-lg font-extrabold tracking-tight">
                  {formatarData(metricas.competenciaUltimo)}
                </div>
              </div>
            )}
          </div>
        </header>

        <AlertPanel alertas={metricas?.alertas} />

        <SectionLabel label="Indicadores Estruturais" />
        <MetricCards metricas={metricas} />

        <div className="sticky top-2 z-20 pb-1">
          <FilterBar
            filtros={filtros}
            filtrosDisponiveis={filtrosDisponiveis}
            handlers={handlers}
            dadosPorMes={dadosPorMes}
          />
        </div>

        <PeriodoCards dadosPorMesTela={dadosPorMesTela} periodos={filtros.periodos} />

        <SectionLabel label="Leitura Visual" />
        <GraficoCarteira dadosPorMes={dadosPorMesTela} />

        <SectionLabel label="Tabela Analítica" />
        <div className="bg-white border border-slate-200 rounded-xl p-4 mb-4 shadow-sm">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="m-0 text-slate-600 text-sm">
              A tabela detalhada foi movida para segundo plano para reduzir ruído visual no topo.
            </p>
            <button
              onClick={() => setShowTable(v => !v)}
              className="px-4 py-[7px] bg-white border border-slate-700 rounded-lg text-slate-700 text-xs font-semibold cursor-pointer transition-colors hover:bg-slate-700 hover:text-white"
            >
              {showTable ? 'Ocultar tabela' : 'Mostrar tabela'}
            </button>
          </div>
        </div>

        {showTable && (
          <DataTablePivot
            dadosPorMes={dadosPorMesTela}
            dadosEstatisticas={dadosEstatisticasFiltrados}
            fechamentoMes={metricas?.competenciaUltimo}
            periodos={filtros.periodos}
            filtrosDimensao={filtros}
            dimensoesAtivas={dimensoesAtivas}
          />
        )}

        <footer className="mt-16 pt-5 border-t border-slate-200 text-center text-slate-400 text-xs">
          Dashboard TG Core - React + FastAPI + Databricks
        </footer>
      </div>
    </div>
  )
}
