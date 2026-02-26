import { useEffect, useRef } from 'react'
import { DropdownFilter } from './filters/DropdownFilter'
import { PeriodFilter } from './filters/PeriodFilter'
import { ActiveChips } from './filters/ActiveChips'

export function FilterBar({ filtros, filtrosDisponiveis, handlers, dadosPorMes, hidePeriod = false }) {
  const filterBarRef = useRef(null)
  const nFiltros = [
    filtros.tipologias, filtros.gestores,
    filtros.clusters,   filtros.empreendimentos,
  ].filter(arr => arr.length > 0).length

  const temFiltro  = nFiltros > 0
  const temPeriodo = !hidePeriod && (
    !filtros.periodos.includes('todos') || filtros.periodos.length > 1
    || !!(filtros.customRange?.start && filtros.customRange?.end)
  )

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return
      const activeEl = document.activeElement
      const focoNaBarra = !!(activeEl && filterBarRef.current?.contains(activeEl))
      const dropdownAberto = !!document.querySelector('[data-filter-dropdown][data-state="open"]')
      if (!focoNaBarra || dropdownAberto) return
      handlers.limparFiltros()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handlers])

  return (
    <div
      ref={filterBarRef}
      className="bg-white border border-slate-200 rounded-xl px-5 py-[18px] mb-5 shadow-sm"
      style={{ borderLeftWidth: '3px', borderLeftColor: temFiltro ? '#2563eb' : '#e2e8f0' }}
    >
      <div className="grid gap-4 mb-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        <DropdownFilter
          label="Tipologia"
          selecionados={filtros.tipologias}
          onToggle={handlers.toggleTipologia}
          opcoes={filtrosDisponiveis.tipologias || []}
        />
        <DropdownFilter
          label="Gestor"
          selecionados={filtros.gestores}
          onToggle={handlers.toggleGestor}
          opcoes={filtrosDisponiveis.gestores || []}
        />
        <DropdownFilter
          label="Cluster"
          selecionados={filtros.clusters}
          onToggle={handlers.toggleCluster}
          opcoes={filtrosDisponiveis.clusters || []}
        />
        <DropdownFilter
          label="Empreendimento"
          selecionados={filtros.empreendimentos}
          onToggle={handlers.toggleEmpreendimento}
          opcoes={filtrosDisponiveis.empreendimentos || []}
          comBusca
        />
      </div>

      <ActiveChips filtros={filtros} handlers={handlers} />

      {!hidePeriod && (
        <div className="border-t border-slate-200 pt-3.5 mb-3.5">
          <PeriodFilter
            periodos={filtros.periodos}
            onToggle={handlers.togglePeriodo}
            dadosPorMes={dadosPorMes}
            customRange={filtros.customRange}
            onCustomRange={handlers.setCustomRange}
          />
        </div>
      )}

      <div className="flex justify-between items-center gap-2.5 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {temFiltro && (
            <span className="px-3 py-1.5 bg-blue-50 border border-blue-500 rounded-md text-blue-600 text-xs font-semibold">
              {nFiltros} filtro{nFiltros > 1 ? 's' : ''} ativo{nFiltros > 1 ? 's' : ''}
            </span>
          )}
        </div>

        {(temFiltro || temPeriodo) && (
          <button
            onClick={handlers.limparFiltros}
            className="px-4 py-[7px] bg-white border border-slate-700 rounded-lg text-slate-700 text-xs font-semibold cursor-pointer transition-colors hover:bg-slate-700 hover:text-white"
          >
            Limpar tudo
          </button>
        )}
      </div>
    </div>
  )
}
