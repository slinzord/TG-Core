export function ActiveChips({ filtros, handlers }) {
  const grupos = [
    { label: 'Tipologia',      values: filtros.tipologias,      toggle: handlers.toggleTipologia },
    { label: 'Gestor',         values: filtros.gestores,        toggle: handlers.toggleGestor },
    { label: 'Cluster',        values: filtros.clusters,        toggle: handlers.toggleCluster },
    { label: 'Empreendimento', values: filtros.empreendimentos, toggle: handlers.toggleEmpreendimento },
  ].filter(g => g.values.length > 0)

  if (grupos.length === 0) return null

  return (
    <div className="flex flex-wrap gap-1.5 py-2.5 border-t border-slate-200 mb-3">
      {grupos.flatMap(g =>
        g.values.map(v => (
          <span
            key={`${g.label}-${v}`}
            title={`Remover: ${g.label} = ${v}`}
            onClick={() => g.toggle(v, true)}
            className="inline-flex items-center gap-1.5 py-[3px] pr-2.5 pl-2 bg-blue-50 border border-blue-500 rounded-full text-slate-800 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
          >
            <span className="text-blue-600 text-[10px] font-bold">{g.label}:</span>
            {v}
            <span className="text-blue-600 font-black text-xs leading-none">×</span>
          </span>
        ))
      )}
    </div>
  )
}
