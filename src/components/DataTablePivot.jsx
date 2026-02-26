// src/components/DataTablePivot.jsx
import { useState, useMemo } from 'react'
import { clsx } from 'clsx'
import { formatarMoeda, formatarPercentual, formatarData } from '../utils/dataUtils'

function TogglePill({ modo, onChange }) {
  return (
    <div className="inline-flex rounded overflow-hidden border border-slate-800 cursor-pointer select-none">
      {[['soma', 'SOMA'], ['media', 'MÉDIA']].map(([val, label]) => (
        <span
          key={val}
          onClick={e => { e.stopPropagation(); onChange(val) }}
          className={clsx(
            'px-[5px] py-[2px] text-[8px] font-bold tracking-[0.3px]',
            modo === val ? 'bg-slate-800 text-white' : 'bg-transparent text-slate-800'
          )}
        >
          {label}
        </span>
      ))}
    </div>
  )
}

function eficCor(v) {
  if (v == null) return null
  if (v >= 95) return '#065f46'
  if (v >= 85) return '#10b981'
  if (v >= 75) return '#f59e0b'
  return '#ef4444'
}

function fmtCell(col, valor) {
  if (valor == null) return '—'
  if (col.tipo === 'moeda') {
    if (valor === 0) return 'R$ 0'
    return formatarMoeda(valor)
  }
  return formatarPercentual(valor)
}

// ── Definições de colunas ──────────────────────────────────────────────────

const DD_MENSAL = [
  { key: 'recebido_em_dia_mes',  label: 'Em Dia',     tipo: 'moeda', isDrillDown: true, parent: 'mensal' },
  { key: 'recebido_recuperacao', label: 'Recuperação', tipo: 'moeda', isDrillDown: true, parent: 'mensal' },
  { key: 'recebido_antecipado',  label: 'Antecipado',  tipo: 'moeda', isDrillDown: true, parent: 'mensal' },
  { key: 'recebido_distratos',   label: 'Distratos',   tipo: 'moeda', isDrillDown: true, parent: 'mensal' },
]

const DD_ACUM = [
  { key: 'recebido_em_dia_acumulado',      label: 'Em Dia\nAcum.',      tipo: 'moeda', isDrillDown: true, parent: 'acum' },
  { key: 'recebido_recuperacao_acumulado', label: 'Recuperação\nAcum.', tipo: 'moeda', isDrillDown: true, parent: 'acum' },
  { key: 'recebido_antecipado_acumulado',  label: 'Antecipado\nAcum.',  tipo: 'moeda', isDrillDown: true, parent: 'acum' },
  { key: 'recebido_distratos_acumulado',   label: 'Distratos\nAcum.',   tipo: 'moeda', isDrillDown: true, parent: 'acum' },
]

const COLUNAS_BASE = [
  { key: 'vencido_mensal',              label: 'Vencido\nMensal',             tipo: 'moeda' },
  { key: 'boletado_mensal',             label: 'Boletado\nMensal',            tipo: 'moeda' },
  { key: 'recebido_total_mes',          label: 'Recebido\nTotal Mês',         tipo: 'moeda', dd: 'mensal' },
  { key: 'inadimplencia_mes',           label: 'Inadimplência\nMensal (R$)',   tipo: 'moeda' },
  { key: 'pct_inadimplencia_mes',       label: '% Inadimplência\nMensal',     tipo: 'pct'   },
  { key: '_eficiencia',                 label: 'Eficiência\nCobrança',        tipo: 'efic',
    note: 'Fórmula: (Recebido em dia + Recuperação) / Boletado mensal × 100\nMede a força de cobrança do time.' },
  { key: 'vencimento_acumulado',        label: 'Vencido\nAcumulado',          tipo: 'moeda',
    note: 'Vencido de Clientes Ativos + Quitados' },
  { key: 'inadimplencia_acumulada',     label: 'Inadimplência\nAcumulada',    tipo: 'moeda' },
  { key: 'pct_inadimplencia_acumulada', label: '% Inadimplência\nAcumulada',  tipo: 'pct'   },
  { key: 'recebido_total_acumulado',    label: 'Recebido\nTotal Acum.',       tipo: 'moeda', dd: 'acum',
    note: 'Clientes Ativos + Quitados + Distratos' },
]

const RUNNING_TOTAL_KEYS = new Set([
  'recebido_total_acumulado',
  'inadimplencia_acumulada',
  'recebido_em_dia_acumulado',
  'recebido_recuperacao_acumulado',
  'recebido_antecipado_acumulado',
  'recebido_distratos_acumulado',
])

const ALL_SINTESE_COLS = [...COLUNAS_BASE, ...DD_MENSAL, ...DD_ACUM]

function computeSintese(rows, allCols) {
  const result = {}
  allCols.forEach(col => {
    if (col.key === '_eficiencia') {
      const sumBol = rows.reduce((s, d) => s + (d.boletado_mensal || 0), 0)
      const sumRec = rows.reduce((s, d) => s + ((d.recebido_em_dia_mes || 0) + (d.recebido_recuperacao || 0)), 0)
      result[col.key] = sumBol > 0 ? (sumRec / sumBol) * 100 : null
    } else if (RUNNING_TOTAL_KEYS.has(col.key)) {
      const lastRow = rows[rows.length - 1]
      const val = lastRow ? (lastRow[col.key] || 0) : null
      result[col.key] = { soma: val, media: val }
    } else if (col.tipo === 'moeda') {
      const soma = rows.reduce((s, d) => s + (d[col.key] || 0), 0)
      result[col.key] = { soma, media: rows.length > 0 ? soma / rows.length : null }
    } else {
      const vals = rows.map(d => d[col.key]).filter(v => v != null)
      result[col.key] = vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : null
    }
  })
  return result
}

export function DataTablePivot({ dadosPorMes, dadosEstatisticas, fechamentoMes, periodos, filtrosDimensao, dimensoesAtivas }) {
  const [modoSintese,    setModoSintese]   = useState('soma')
  const [modoVisual,     setModoVisual]    = useState('mensal')
  const [expandedMensal, setExpandedMensal] = useState(false)
  const [expandedAcum,   setExpandedAcum]   = useState(false)

  const dadosComEfic = useMemo(() => {
    if (!dadosPorMes) return []
    return dadosPorMes.map(d => {
      if (d.tipo_registro !== 'historico') return { ...d, _eficiencia: null }
      const efic = d.boletado_mensal > 0
        ? ((d.recebido_em_dia_mes + d.recebido_recuperacao) / d.boletado_mensal) * 100
        : null
      return { ...d, _eficiencia: efic }
    })
  }, [dadosPorMes])

  const COLUNAS = useMemo(() => {
    const cols = []
    COLUNAS_BASE.forEach(col => {
      cols.push(col)
      if (col.dd === 'mensal' && expandedMensal) DD_MENSAL.forEach(d => cols.push(d))
      if (col.dd === 'acum'   && expandedAcum)   DD_ACUM.forEach(d => cols.push(d))
    })
    return cols
  }, [expandedMensal, expandedAcum])

  const renderItems = useMemo(() => {
    const items = []
    const isRolling = periodos && (periodos.includes('6m') || periodos.includes('12m'))

    if (isRolling) {
      dadosComEfic.forEach(d => items.push({ type: 'row', data: d }))
      const histRows = dadosComEfic.filter(d => d.tipo_registro === 'historico')
      if (histRows.length > 0) {
        const label = periodos.includes('6m') ? 'ÚLT. 6M' : 'ÚLT. 12M'
        items.push({ type: 'summary', topLabel: label, nMeses: histRows.length,
          sintese: computeSintese(histRows, ALL_SINTESE_COLS) })
      }
    } else {
      const yearMap   = {}
      const yearOrder = []
      dadosComEfic.forEach(d => {
        const yr = d.competencia.slice(0, 4)
        if (!yearMap[yr]) { yearMap[yr] = []; yearOrder.push(yr) }
        yearMap[yr].push(d)
      })

      const yearSintese = {}
      yearOrder.forEach(yr => {
        const allRows  = yearMap[yr]
        const histRows = allRows.filter(d => d.tipo_registro === 'historico')
        const baseRows = histRows.length > 0 ? histRows : allRows
        yearSintese[yr] = { data: computeSintese(baseRows, ALL_SINTESE_COLS),
          nMeses: baseRows.length, hasHist: histRows.length > 0 }
      })

      dadosComEfic.forEach(d => {
        items.push({ type: 'row', data: d })
        const yr     = d.competencia.slice(0, 4)
        const yrRows = yearMap[yr]
        if (d === yrRows[yrRows.length - 1]) {
          const s = yearSintese[yr]
          items.push({ type: 'summary', topLabel: yr, nMeses: s.nMeses,
            sintese: s.data, hasHist: s.hasHist })
        }
      })
    }
    return items
  }, [dadosComEfic, periodos])

  const annualSummaryItems = useMemo(() => {
    const items = []
    const isRolling = periodos && (periodos.includes('6m') || periodos.includes('12m'))

    if (isRolling) {
      const histRows = dadosComEfic.filter(d => d.tipo_registro === 'historico')
      if (histRows.length > 0) {
        const label = periodos.includes('6m') ? 'ULT. 6M' : 'ULT. 12M'
        items.push({
          type: 'summary',
          topLabel: label,
          nMeses: histRows.length,
          sintese: computeSintese(histRows, ALL_SINTESE_COLS),
        })
      }
      return items
    }

    const yearMap = {}
    const yearOrder = []
    dadosComEfic.forEach(d => {
      const yr = d.competencia.slice(0, 4)
      if (!yearMap[yr]) { yearMap[yr] = []; yearOrder.push(yr) }
      yearMap[yr].push(d)
    })

    yearOrder.forEach(yr => {
      const allRows  = yearMap[yr]
      const histRows = allRows.filter(d => d.tipo_registro === 'historico')
      const baseRows = histRows.length > 0 ? histRows : allRows
      items.push({
        type: 'summary',
        topLabel: yr,
        nMeses: baseRows.length,
        sintese: computeSintese(baseRows, ALL_SINTESE_COLS),
        hasHist: histRows.length > 0,
      })
    })

    return items
  }, [dadosComEfic, periodos])

  if (!dadosPorMes || dadosPorMes.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl py-[60px] px-5 text-center shadow-sm">
        <p className="text-slate-500 text-base m-0">
          Nenhum registro encontrado para o período selecionado
        </p>
      </div>
    )
  }

  const nHist = dadosComEfic.filter(d => d.tipo_registro === 'historico').length

  // Shared class strings
  const TH = 'p-[8px_10px] text-slate-600 text-[10px] font-bold tracking-[0.3px] text-right align-bottom whitespace-pre-wrap leading-[1.3] bg-slate-100'
  const TD = 'p-[6px_10px] text-xs text-right font-medium whitespace-nowrap border-b border-slate-200'
  const TD_SINTESE = 'p-[6px_10px] text-xs text-right font-bold whitespace-nowrap text-slate-800 bg-blue-100 border-y-2 border-indigo-200'

  const thToggleBtn = (expanded, onToggle) => (
    <button
      onClick={e => { e.stopPropagation(); onToggle(x => !x) }}
      className={clsx(
        'inline-flex items-center justify-center px-[5px] py-[2px] border border-slate-300 rounded text-slate-800 cursor-pointer text-[10px] leading-none shrink-0 ml-[5px] align-middle',
        expanded ? 'bg-blue-100' : 'bg-slate-100'
      )}
    >
      {expanded ? '◀' : '▶'}
    </button>
  )

  const activeItems = modoVisual === 'mensal' ? renderItems : annualSummaryItems
  const activeCount = modoVisual === 'mensal' ? dadosPorMes.length : annualSummaryItems.length

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      {/* Cabeçalho da seção */}
      <div className="flex justify-between items-center px-[18px] py-[13px] bg-slate-50 border-b border-slate-200">
        <div className="flex items-center gap-3.5">
          <span className="text-slate-800 text-[13px] font-bold uppercase tracking-[0.5px]">
            {modoVisual === 'mensal' ? 'Tabela Mensal' : 'Consolidado Anual'}
          </span>
          {fechamentoMes && (
            <span className="px-2.5 py-[3px] bg-blue-50 border border-blue-200 rounded-xl text-blue-600 text-[11px] font-bold tracking-[0.3px]">
              Fechamento: {formatarData(fechamentoMes)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-lg overflow-hidden border border-slate-700">
            <button
              onClick={() => setModoVisual('mensal')}
              className={clsx(
                'px-3 py-[5px] text-[11px] font-bold transition-colors',
                modoVisual === 'mensal' ? 'bg-slate-700 text-white' : 'bg-white text-slate-700'
              )}
            >
              Mensal
            </button>
            <button
              onClick={() => setModoVisual('anual')}
              className={clsx(
                'px-3 py-[5px] text-[11px] font-bold transition-colors',
                modoVisual === 'anual' ? 'bg-slate-700 text-white' : 'bg-white text-slate-700'
              )}
            >
              Consolidado anual
            </button>
          </div>
          <span className="text-slate-400 text-[10px]">
            {`${activeCount} ${modoVisual === 'mensal'
              ? (activeCount === 1 ? 'linha' : 'linhas')
              : (activeCount === 1 ? 'ano' : 'anos')} � ${COLUNAS_BASE.length} colunas`}
          </span>
        </div>
      </div>

      {/* Tabela */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-slate-100">
              <th className={clsx(TH, 'text-center border-r-2 border-slate-200 sticky left-0 bg-slate-100 z-10 min-w-[72px]')}>
                Data
              </th>
              {COLUNAS.map(col => {
                const isDrillDown    = col.isDrillDown
                const isParentMensal = col.dd === 'mensal'
                const isParentAcum   = col.dd === 'acum'
                const hasBtn = isParentMensal || isParentAcum

                return (
                  <th
                    key={col.key}
                    title={col.note || undefined}
                    className={clsx(
                      TH, 'min-w-[90px]',
                      isDrillDown ? 'bg-slate-200 border-l-2 border-slate-200' : '',
                      col.note ? 'cursor-help' : '',
                      hasBtn ? 'whitespace-normal' : ''
                    )}
                  >
                    {hasBtn ? (
                      <div className="flex items-end justify-end">
                        <span className="whitespace-pre-wrap leading-[1.3]">
                          {col.label}
                          {col.note && <span className="opacity-70 text-[9px] ml-[3px]">ⓘ</span>}
                        </span>
                        {isParentMensal && thToggleBtn(expandedMensal, setExpandedMensal)}
                        {isParentAcum   && thToggleBtn(expandedAcum,   setExpandedAcum)}
                      </div>
                    ) : (
                      <>
                        {col.label}
                        {col.note && <span className="opacity-70 text-[9px] ml-[3px]">ⓘ</span>}
                      </>
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {activeItems.map((item, ri) => {

              // ── Linha de síntese ─────────────────────────────────────────
              if (item.type === 'summary') {
                return (
                  <tr key={`summary-${ri}`}>
                    <td className={clsx(TD_SINTESE, 'text-center border-r-2 border-indigo-200 sticky left-0 bg-blue-100 z-[5]')}>
                      {item.topLabel}
                      <div className="flex justify-center mt-1">
                        <TogglePill modo={modoSintese} onChange={setModoSintese} />
                      </div>
                    </td>
                    {COLUNAS.map(col => {
                      const raw      = item.sintese[col.key]
                      const valor    = col.tipo === 'moeda' ? raw?.[modoSintese] : raw
                      const aggLabel = col.tipo === 'moeda'
                        ? (modoSintese === 'soma' ? 'SOMA' : 'MÉDIA')
                        : 'MÉDIA'
                      const isEfic = col.key === '_eficiencia'
                      const cor    = isEfic ? (eficCor(valor) ?? '#1e3a5f') : '#1e3a5f'

                      return (
                        <td
                          key={col.key}
                          className={clsx(TD_SINTESE, col.isDrillDown ? 'border-l border-blue-200' : '')}
                          style={{ color: cor, fontWeight: isEfic ? '700' : undefined }}
                        >
                          {fmtCell(col, valor)}
                          <span className="block text-[8px] text-blue-600 font-semibold tracking-[0.3px] mt-[1px]">
                            {aggLabel}
                          </span>
                        </td>
                      )
                    })}
                  </tr>
                )
              }

              // ── Linha normal ─────────────────────────────────────────────
              const linha    = item.data
              const futuro   = linha.tipo_registro === 'futuro'
              const fechando = !futuro && linha.competencia === fechamentoMes

              return (
                <tr
                  key={ri}
                  className={clsx(
                    'transition-colors hover:bg-blue-50',
                    fechando ? 'bg-blue-50' : ri % 2 === 0 ? 'bg-white' : 'bg-slate-50'
                  )}
                >
                  <td
                    className={clsx(
                      TD, 'text-center font-bold sticky left-0 z-[5] bg-inherit',
                      fechando ? 'text-blue-600 border-r-[3px] border-blue-600' : 'text-slate-800 border-r-2 border-slate-200'
                    )}
                  >
                    {formatarData(linha.competencia)}
                    {futuro && (
                      <span className="block text-[8px] text-slate-500 font-semibold tracking-[0.3px]">
                        PROJETADO
                      </span>
                    )}
                    {fechando && (
                      <span className="block text-[8px] text-blue-600 font-bold tracking-[0.5px]">
                        FECHAMENTO
                      </span>
                    )}
                  </td>

                  {COLUNAS.map(col => {
                    const valor  = linha[col.key]
                    const isEfic = col.key === '_eficiencia'
                    const cor    = isEfic ? (eficCor(valor) ?? '#1e3a5f') : '#1e3a5f'

                    return (
                      <td
                        key={col.key}
                        className={clsx(
                          TD,
                          col.isDrillDown ? 'bg-blue-50 border-l border-slate-200' : 'bg-transparent'
                        )}
                        style={{
                          color:     cor,
                          fontStyle: futuro ? 'italic' : 'normal',
                          fontWeight: isEfic ? '700' : '500',
                        }}
                      >
                        {fmtCell(col, valor)}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Rodapé */}
      <div className="px-[18px] py-[9px] bg-slate-50 border-t border-slate-200 flex justify-end text-[10px] text-slate-500">
        <span>
          {nHist} {nHist === 1 ? 'mês histórico' : 'meses históricos'} exibidos
        </span>
      </div>
    </div>
  )
}


