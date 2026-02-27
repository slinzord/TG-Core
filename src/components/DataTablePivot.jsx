import { Fragment, useState, useMemo } from 'react'
import { clsx } from 'clsx'
import { formatarMoeda, formatarPercentual, formatarData } from '../utils/dataUtils'

function TogglePill({ modo, onChange }) {
  return (
    <div className="inline-flex rounded overflow-hidden border border-slate-800 cursor-pointer select-none">
      {[['soma', 'SOMA'], ['media', 'MEDIA']].map(([val, label]) => (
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
  if (valor == null) return '-'
  if (col.tipo === 'moeda') {
    if (valor === 0) return 'R$ 0'
    return formatarMoeda(valor)
  }
  return formatarPercentual(valor)
}

function getSummaryValue(raw, col, modoSintese) {
  if (raw == null) return null
  if (col.tipo !== 'moeda') return raw

  if (typeof raw === 'object') {
    if (raw[modoSintese] != null) return raw[modoSintese]
    if (raw.soma != null) return raw.soma
    if (raw.media != null) return raw.media
  }

  return raw
}

const DD_MENSAL = [
  { key: 'recebido_em_dia_mes', label: 'Em Dia', tipo: 'moeda', isDrillDown: true, parent: 'mensal' },
  { key: 'recebido_recuperacao', label: 'Recuperacao', tipo: 'moeda', isDrillDown: true, parent: 'mensal' },
  { key: 'recebido_antecipado', label: 'Antecipado', tipo: 'moeda', isDrillDown: true, parent: 'mensal' },
  { key: 'recebido_distratos', label: 'Distratos', tipo: 'moeda', isDrillDown: true, parent: 'mensal' },
]

const DD_ACUM = [
  { key: 'recebido_em_dia_acumulado', label: 'Em Dia\nAcum.', tipo: 'moeda', isDrillDown: true, parent: 'acum' },
  { key: 'recebido_recuperacao_acumulado', label: 'Recuperacao\nAcum.', tipo: 'moeda', isDrillDown: true, parent: 'acum' },
  { key: 'recebido_antecipado_acumulado', label: 'Antecipado\nAcum.', tipo: 'moeda', isDrillDown: true, parent: 'acum' },
  { key: 'recebido_distratos_acumulado', label: 'Distratos\nAcum.', tipo: 'moeda', isDrillDown: true, parent: 'acum' },
]

const COLUNAS_BASE = [
  { key: 'vencido_mensal', label: 'Vencido\nMensal', tipo: 'moeda' },
  { key: 'boletado_mensal', label: 'Boletado\nMensal', tipo: 'moeda' },
  { key: 'recebido_total_mes', label: 'Recebido\nTotal Mes', tipo: 'moeda', dd: 'mensal' },
  { key: 'inadimplencia_mes', label: 'Inadimplencia\nMensal (R$)', tipo: 'moeda' },
  { key: 'pct_inadimplencia_mes', label: '% Inadimplencia\nMensal', tipo: 'pct' },
  {
    key: '_eficiencia',
    label: 'Eficiencia\nCobranca',
    tipo: 'efic',
    note: 'Formula: (Recebido em dia + Recuperacao) / Boletado mensal x 100',
  },
  { key: 'vencimento_acumulado', label: 'Vencido\nAcumulado', tipo: 'moeda' },
  { key: 'inadimplencia_acumulada', label: 'Inadimplencia\nAcumulada', tipo: 'moeda' },
  { key: 'pct_inadimplencia_acumulada', label: '% Inadimplencia\nAcumulada', tipo: 'pct' },
  { key: 'recebido_total_acumulado', label: 'Recebido\nTotal Acum.', tipo: 'moeda', dd: 'acum' },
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
      return
    }

    if (RUNNING_TOTAL_KEYS.has(col.key)) {
      const lastRow = rows[rows.length - 1]
      const val = lastRow ? (lastRow[col.key] || 0) : null
      result[col.key] = { soma: val, media: val }
      return
    }

    if (col.tipo === 'moeda') {
      const soma = rows.reduce((s, d) => s + (d[col.key] || 0), 0)
      result[col.key] = { soma, media: rows.length > 0 ? soma / rows.length : null }
      return
    }

    const vals = rows.map(d => d[col.key]).filter(v => v != null)
    result[col.key] = vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : null
  })

  return result
}

function addEfic(row) {
  if (row.tipo_registro !== 'historico') return { ...row, _eficiencia: null }

  const efic = row.boletado_mensal > 0
    ? ((row.recebido_em_dia_mes + row.recebido_recuperacao) / row.boletado_mensal) * 100
    : null

  return { ...row, _eficiencia: efic }
}

function normalizeYm(value) {
  if (!value) return ''
  const s = String(value)
  if (s.length >= 7 && s[4] === '-') return s.slice(0, 7)
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return s
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${d.getFullYear()}-${m}`
}

function normalizeYear(value) {
  if (!value) return ''
  const s = String(value)
  if (s.length >= 4 && /^\d{4}/.test(s)) return s.slice(0, 4)
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return s.slice(0, 4)
  return String(d.getFullYear())
}

export function DataTablePivot({
  dadosPorMes,
  dadosDetalhados = [],
  fechamentoMes,
  periodos,
}) {
  const [modoSintese, setModoSintese] = useState('soma')
  const [modoVisual, setModoVisual] = useState('mensal')
  const [agruparMeses, setAgruparMeses] = useState(false)
  const [expandedMensal, setExpandedMensal] = useState(false)
  const [expandedAcum, setExpandedAcum] = useState(false)
  const [opened, setOpened] = useState({})

  const dadosComEfic = useMemo(() => (dadosPorMes || []).map(addEfic), [dadosPorMes])
  const detalhesComEfic = useMemo(() => (dadosDetalhados || []).map(addEfic), [dadosDetalhados])

  const colunas = useMemo(() => {
    const cols = []
    COLUNAS_BASE.forEach(col => {
      cols.push(col)
      if (col.dd === 'mensal' && expandedMensal) DD_MENSAL.forEach(d => cols.push(d))
      if (col.dd === 'acum' && expandedAcum) DD_ACUM.forEach(d => cols.push(d))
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
        items.push({
          type: 'summary',
          topLabel: periodos.includes('6m') ? 'ULT. 6M' : 'ULT. 12M',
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

      const yearSintese = {}
      yearOrder.forEach(yr => {
        const allRows = yearMap[yr]
        yearSintese[yr] = {
          data: computeSintese(allRows, ALL_SINTESE_COLS),
          nMeses: allRows.length,
        }
      })

    dadosComEfic.forEach(d => {
      items.push({ type: 'row', data: d })
      const yr = d.competencia.slice(0, 4)
      const yrRows = yearMap[yr]
      if (d === yrRows[yrRows.length - 1]) {
        items.push({
          type: 'summary',
          topLabel: yr,
          nMeses: yearSintese[yr].nMeses,
          sintese: yearSintese[yr].data,
          year: yr,
        })
      }
    })

    return items
  }, [dadosComEfic, periodos])

  const annualSummaryItems = useMemo(() => {
    const items = []
    const isRolling = periodos && (periodos.includes('6m') || periodos.includes('12m'))

    if (isRolling) {
      const histRows = dadosComEfic.filter(d => d.tipo_registro === 'historico')
      if (histRows.length > 0) {
        items.push({
          type: 'summary',
          topLabel: periodos.includes('6m') ? 'ULT. 6M' : 'ULT. 12M',
          nMeses: histRows.length,
          sintese: computeSintese(histRows, ALL_SINTESE_COLS),
          rolling: true,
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
      const allRows = yearMap[yr]
      items.push({
        type: 'summary',
        topLabel: yr,
        nMeses: allRows.length,
        sintese: computeSintese(allRows, ALL_SINTESE_COLS),
        year: yr,
      })
    })

    return items
  }, [dadosComEfic, periodos])

  const detalhamentoMensal = useMemo(() => {
    const map = {}

    const byComp = {}
    detalhesComEfic.forEach(row => {
      const comp = normalizeYm(row.competencia)
      if (!byComp[comp]) byComp[comp] = []
      byComp[comp].push(row)
    })

    Object.entries(byComp).forEach(([comp, rows]) => {
      map[`mensal:${comp}`] = rows
        .slice()
        .sort((a, b) => (a.nome_empreendimento || '').localeCompare(b.nome_empreendimento || ''))
    })

    return map
  }, [detalhesComEfic])

  const detalhamentoAnual = useMemo(() => {
    const map = {}

    const isRolling = periodos && (periodos.includes('6m') || periodos.includes('12m'))
    if (isRolling) {
      const histRows = detalhesComEfic.filter(d => d.tipo_registro === 'historico')
      const byEmp = {}
      histRows.forEach(r => {
        const emp = r.nome_empreendimento || 'Sem nome'
        if (!byEmp[emp]) byEmp[emp] = []
        byEmp[emp].push(r)
      })

      map['anual:rolling'] = Object.entries(byEmp)
        .map(([empreendimento, rows]) => ({
          empreendimento,
          sintese: computeSintese(rows.sort((a, b) => a.competencia.localeCompare(b.competencia)), ALL_SINTESE_COLS),
        }))
        .sort((a, b) => a.empreendimento.localeCompare(b.empreendimento))

      return map
    }

    const byYear = {}
    detalhesComEfic.forEach(r => {
      const yr = normalizeYear(r.competencia)
      if (!byYear[yr]) byYear[yr] = []
      byYear[yr].push(r)
    })

    Object.entries(byYear).forEach(([yr, rows]) => {
      const byEmp = {}
      rows.forEach(r => {
        const emp = r.nome_empreendimento || 'Sem nome'
        if (!byEmp[emp]) byEmp[emp] = []
        byEmp[emp].push(r)
      })

      map[`anual:${yr}`] = Object.entries(byEmp)
        .map(([empreendimento, empRows]) => ({
          empreendimento,
          sintese: computeSintese(
            empRows.sort((a, b) => a.competencia.localeCompare(b.competencia)),
            ALL_SINTESE_COLS
          ),
        }))
        .sort((a, b) => a.empreendimento.localeCompare(b.empreendimento))
    })

    return map
  }, [detalhesComEfic, periodos])

  if (!dadosPorMes || dadosPorMes.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl py-[60px] px-5 text-center shadow-sm">
        <p className="text-slate-500 text-base m-0">Nenhum registro encontrado para o periodo selecionado</p>
      </div>
    )
  }

  const nHist = dadosComEfic.filter(d => d.tipo_registro === 'historico').length
  const th = 'p-[8px_10px] text-slate-600 text-[10px] font-bold tracking-[0.3px] text-right align-bottom whitespace-pre-wrap leading-[1.3] bg-slate-100'
  const td = 'p-[6px_10px] text-xs text-right font-medium whitespace-nowrap border-b border-slate-200'
  const tdSintese = 'p-[6px_10px] text-xs text-right font-bold whitespace-nowrap text-slate-800 bg-blue-100 border-y border-indigo-200'

  const isMensalAgrupado = modoVisual === 'mensal' && agruparMeses
  const activeItems = modoVisual === 'mensal'
    ? (isMensalAgrupado ? annualSummaryItems : renderItems)
    : annualSummaryItems
  const activeCount = modoVisual === 'mensal'
    ? (isMensalAgrupado ? annualSummaryItems.length : dadosPorMes.length)
    : annualSummaryItems.length

  const toggleOpen = (key) => setOpened(prev => ({ ...prev, [key]: !prev[key] }))

  const renderExpandButton = (key) => (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); toggleOpen(key) }}
      className={clsx(
        'ml-1 inline-flex items-center justify-center w-5 h-5 rounded border text-[11px] font-bold leading-none',
        'border-slate-400 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer shadow-sm'
      )}
      title="Mostrar composicao por empreendimento"
    >
      {opened[key] ? '−' : '+'}
    </button>
  )

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <div className="flex justify-between items-center px-[18px] py-[13px] bg-slate-50 border-b border-slate-200">
        <div className="flex items-center gap-3.5">
          <span className="text-slate-800 text-[13px] font-bold uppercase tracking-[0.5px]">TABELA</span>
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
          {modoVisual === 'mensal' && (
            <button
              onClick={() => setAgruparMeses(v => !v)}
              className={clsx(
                'px-2.5 py-1 rounded-md border text-[10px] font-bold uppercase tracking-[0.4px] transition-colors',
                agruparMeses
                  ? 'border-slate-700 bg-slate-700 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              )}
              title="Agrupa os meses em blocos anuais para leitura mais compacta"
            >
              Agrupar meses
            </button>
          )}
          {fechamentoMes && (
            <span className="px-2.5 py-[3px] bg-blue-50 border border-blue-200 rounded-xl text-blue-600 text-[11px] font-bold tracking-[0.3px]">
              Fechamento: {formatarData(fechamentoMes)}
            </span>
          )}
        </div>

        <span className="text-slate-400 text-[10px]">
          {`${activeCount} ${modoVisual === 'mensal' ? (agruparMeses ? (activeCount === 1 ? 'ano agrupado' : 'anos agrupados') : (activeCount === 1 ? 'linha' : 'linhas')) : (activeCount === 1 ? 'ano' : 'anos')} · ${COLUNAS_BASE.length} colunas`}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-slate-100">
              <th className={clsx(th, 'text-center border-r-2 border-slate-200 sticky left-0 bg-slate-100 z-10 min-w-[160px]')}>Data</th>
              {colunas.map(col => {
                const isParentMensal = col.dd === 'mensal'
                const isParentAcum = col.dd === 'acum'
                const hasBtn = isParentMensal || isParentAcum

                return (
                  <th
                    key={col.key}
                    title={col.note || undefined}
                    className={clsx(
                      th,
                      'min-w-[90px]',
                      col.isDrillDown ? 'bg-slate-200 border-l-2 border-slate-200' : '',
                      col.note ? 'cursor-help' : '',
                      hasBtn ? 'whitespace-normal' : ''
                    )}
                  >
                    {hasBtn ? (
                      <div className="flex items-end justify-end">
                        <span className="whitespace-pre-wrap leading-[1.3]">{col.label}</span>
                        {isParentMensal && (
                          <button
                            onClick={e => { e.stopPropagation(); setExpandedMensal(x => !x) }}
                            className={clsx(
                              'inline-flex items-center justify-center px-[5px] py-[2px] border border-slate-300 rounded text-slate-800 cursor-pointer text-[10px] leading-none shrink-0 ml-[5px] align-middle',
                              expandedMensal ? 'bg-blue-100' : 'bg-slate-100'
                            )}
                          >
                            {expandedMensal ? '<' : '>'}
                          </button>
                        )}
                        {isParentAcum && (
                          <button
                            onClick={e => { e.stopPropagation(); setExpandedAcum(x => !x) }}
                            className={clsx(
                              'inline-flex items-center justify-center px-[5px] py-[2px] border border-slate-300 rounded text-slate-800 cursor-pointer text-[10px] leading-none shrink-0 ml-[5px] align-middle',
                              expandedAcum ? 'bg-blue-100' : 'bg-slate-100'
                            )}
                          >
                            {expandedAcum ? '<' : '>'}
                          </button>
                        )}
                      </div>
                    ) : col.label}
                  </th>
                )
              })}
            </tr>
          </thead>

          <tbody>
            {activeItems.map((item, ri) => {
              if (item.type === 'summary') {
                const parentKey = modoVisual === 'anual'
                  ? (item.year ? `anual:${item.year}` : 'anual:rolling')
                  : `mensal-summary:${item.topLabel}`

                const details = modoVisual === 'anual'
                  ? (detalhamentoAnual[parentKey] || [])
                  : []


                return (
                  <Fragment key={`summary-block-${ri}`}>
                    <tr key={`summary-${ri}`}>
                      <td
                        className={clsx(
                          tdSintese,
                          'text-center sticky left-0 bg-blue-100 z-[5]',
                          modoVisual === 'anual' ? 'border-r border-indigo-200' : 'border-r-2 border-indigo-200'
                        )}
                      >
                        <div className="inline-flex items-center">
                          {item.topLabel}
                          {modoVisual === 'anual' && renderExpandButton(parentKey)}
                        </div>
                        <div className="flex justify-center mt-1">
                          <TogglePill modo={modoSintese} onChange={setModoSintese} />
                        </div>
                      </td>
                      {colunas.map(col => {
                        const raw = item.sintese[col.key]
                        const valor = getSummaryValue(raw, col, modoSintese)
                        const aggLabel = col.tipo === 'moeda'
                          ? (modoSintese === 'soma' ? 'SOMA' : 'MEDIA')
                          : 'MEDIA'
                        const isEfic = col.key === '_eficiencia'
                        const cor = isEfic ? (eficCor(valor) ?? '#1e3a5f') : '#1e3a5f'

                        return (
                          <td
                            key={col.key}
                            className={clsx(tdSintese, col.isDrillDown ? 'border-l border-blue-200' : '')}
                            style={{ color: cor, fontWeight: isEfic ? '700' : undefined }}
                          >
                            {fmtCell(col, valor)}
                            <span className="block text-[8px] text-blue-600 font-semibold tracking-[0.3px] mt-[1px]">{aggLabel}</span>
                          </td>
                        )
                      })}
                    </tr>

                    {modoVisual === 'anual' && opened[parentKey] && details.map((detail, detailIndex) => (
                      <tr
                        key={`${parentKey}:${detail.empreendimento}`}
                        className={clsx(
                          detailIndex % 2 === 0 ? 'bg-blue-50' : 'bg-white',
                          'hover:bg-blue-100/60'
                        )}
                      >
                        <td
                          className={clsx(
                            td,
                            'text-left font-semibold sticky left-0 z-[4] bg-slate-50',
                            modoVisual === 'anual' ? 'border-r border-slate-200' : 'border-r-2 border-slate-200'
                          )}
                        >
                          <span className="inline-flex items-center gap-1">
                            <span className="text-slate-400">-</span>
                            <span>{detail.empreendimento}</span>
                          </span>
                        </td>
                        {colunas.map(col => {
                          const raw = detail.sintese[col.key]
                          const valor = getSummaryValue(raw, col, modoSintese)
                          const isEfic = col.key === '_eficiencia'
                          const cor = isEfic ? (eficCor(valor) ?? '#1e3a5f') : '#334155'

                          return (
                            <td
                              key={col.key}
                              className={clsx(td, col.isDrillDown ? 'bg-slate-100 border-l border-slate-200' : 'bg-transparent')}
                              style={{ color: cor, fontWeight: isEfic ? '700' : '500' }}
                            >
                              {fmtCell(col, valor)}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                    {modoVisual === 'anual' && opened[parentKey] && details.length === 0 && (
                      <tr className="bg-slate-50">
                        <td className={clsx(td, 'text-left font-semibold sticky left-0 z-[4] bg-slate-50 border-r border-slate-200')}>
                          Sem composicao encontrada para este periodo.
                        </td>
                        <td colSpan={colunas.length} className={clsx(td, 'text-left text-slate-400')}>
                          Verifique se ha dados por empreendimento no recorte atual.
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              }

              const linha = item.data
              const parentKey = `mensal:${normalizeYm(linha.competencia)}`
              const details = detalhamentoMensal[parentKey] || []
              const futuro = linha.tipo_registro === 'futuro'
              const fechando = !futuro && linha.competencia === fechamentoMes

              return (
                <Fragment key={`row-block-${ri}`}>
                  <tr
                    key={`row-${ri}`}
                    className={clsx(
                      'transition-colors hover:bg-blue-50',
                      fechando ? 'bg-blue-50' : ri % 2 === 0 ? 'bg-white' : 'bg-slate-50'
                    )}
                  >
                    <td
                      className={clsx(
                        td,
                        'text-center font-bold sticky left-0 z-[5] bg-inherit',
                        fechando ? 'text-blue-600 border-r-[3px] border-blue-600' : 'text-slate-800 border-r-2 border-slate-200'
                      )}
                    >
                      <div className="inline-flex items-center">
                        {formatarData(linha.competencia)}
                        {modoVisual === 'mensal' && renderExpandButton(parentKey)}
                      </div>
                      {futuro && <span className="block text-[8px] text-slate-500 font-semibold tracking-[0.3px]">PROJETADO</span>}
                      {fechando && <span className="block text-[8px] text-blue-600 font-bold tracking-[0.5px]">FECHAMENTO</span>}
                    </td>

                    {colunas.map(col => {
                      const valor = linha[col.key]
                      const isEfic = col.key === '_eficiencia'
                      const cor = isEfic ? (eficCor(valor) ?? '#1e3a5f') : '#1e3a5f'

                      return (
                        <td
                          key={col.key}
                          className={clsx(td, col.isDrillDown ? 'bg-blue-50 border-l border-slate-200' : 'bg-transparent')}
                          style={{ color: cor, fontStyle: futuro ? 'italic' : 'normal', fontWeight: isEfic ? '700' : '500' }}
                        >
                          {fmtCell(col, valor)}
                        </td>
                      )
                    })}
                  </tr>

                  {modoVisual === 'mensal' && opened[parentKey] && details.map((detail, detailIndex) => (
                    <tr
                      key={`${parentKey}:${detail.nome_empreendimento}`}
                      className={clsx(
                        detailIndex % 2 === 0 ? 'bg-blue-50' : 'bg-white',
                        'hover:bg-blue-100/60'
                      )}
                    >
                      <td className={clsx(td, 'text-left font-semibold sticky left-0 z-[4] bg-slate-50 border-r-2 border-slate-200')}>
                        <span className="inline-flex items-center gap-1">
                          <span className="text-slate-400">-</span>
                          <span>{detail.nome_empreendimento || 'Sem nome'}</span>
                        </span>
                      </td>
                      {colunas.map(col => {
                        const valor = detail[col.key]
                        const isEfic = col.key === '_eficiencia'
                        const cor = isEfic ? (eficCor(valor) ?? '#1e3a5f') : '#334155'

                        return (
                          <td
                            key={col.key}
                            className={clsx(td, col.isDrillDown ? 'bg-slate-100 border-l border-slate-200' : 'bg-transparent')}
                            style={{ color: cor, fontWeight: isEfic ? '700' : '500' }}
                          >
                            {fmtCell(col, valor)}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                  {modoVisual === 'mensal' && opened[parentKey] && details.length === 0 && (
                    <tr className="bg-slate-50">
                      <td className={clsx(td, 'text-left font-semibold sticky left-0 z-[4] bg-slate-50 border-r-2 border-slate-200')}>
                        Sem composicao encontrada para este mes.
                      </td>
                      <td colSpan={colunas.length} className={clsx(td, 'text-left text-slate-400')}>
                        Verifique se ha dados por empreendimento no recorte atual.
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="px-[18px] py-[9px] bg-slate-50 border-t border-slate-200 flex justify-end text-[10px] text-slate-500">
        <span>{nHist} {nHist === 1 ? 'mes historico' : 'meses historicos'} exibidos</span>
      </div>
    </div>
  )
}

