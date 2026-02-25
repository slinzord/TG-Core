import { useState, useRef, useEffect, useCallback } from 'react'
import { clsx } from 'clsx'

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const MIN_YEAR = 2023
const MAX_FUTURE_YEAR = 2030

function MonthPicker({ value, onChange, maxValue, minValue, label, allowFuture }) {
  const [open, setOpen] = useState(false)
  const [year, setYear] = useState(() => {
    if (value) return parseInt(value.slice(0, 4))
    const now = new Date()
    return now.getFullYear()
  })
  const ref = useRef(null)

  const now = new Date()
  const nowYear = now.getFullYear()
  const nowMonth = now.getMonth() + 1
  const maxYear = allowFuture ? MAX_FUTURE_YEAR : nowYear

  useEffect(() => {
    if (value) setYear(parseInt(value.slice(0, 4)))
  }, [value])

  useEffect(() => {
    if (!open) return
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const isDisabled = (y, m) => {
    const ym = `${y}-${String(m).padStart(2, '0')}`
    if (y < MIN_YEAR) return true
    if (!allowFuture && (y > nowYear || (y === nowYear && m > nowMonth))) return true
    if (allowFuture && y > MAX_FUTURE_YEAR) return true
    if (minValue && ym < minValue) return true
    if (maxValue && ym > maxValue) return true
    return false
  }

  const handleSelect = (m) => {
    const ym = `${year}-${String(m).padStart(2, '0')}`
    if (!isDisabled(year, m)) {
      onChange(ym)
      setOpen(false)
    }
  }

  const displayLabel = value
    ? `${MESES[parseInt(value.slice(5, 7)) - 1]}/${value.slice(0, 4)}`
    : label

  const isActive = !!value

  return (
    <div ref={ref} className="relative inline-block">
      <button
        aria-label={`Selecionar ${label}`}
        onClick={() => setOpen(o => !o)}
        className={clsx(
          'px-3 py-[5px] border-2 border-slate-800 rounded-[20px] text-[11px] font-bold cursor-pointer flex items-center gap-[5px] whitespace-nowrap',
          isActive ? 'bg-slate-800 text-white' : 'bg-white text-slate-800'
        )}
      >
        <span className={clsx('text-[10px]', isActive ? 'opacity-75' : 'opacity-55')}>{label}:</span>
        {displayLabel !== label ? displayLabel : <span className="opacity-50">— selecione —</span>}
        <span className="text-[8px] opacity-60 ml-0.5">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`Seletor de mês para ${label}`}
          className="absolute top-[calc(100%+6px)] left-0 z-[9999] bg-white border-2 border-slate-800 rounded-xl p-3 shadow-xl min-w-[200px]"
        >
          {/* Year nav */}
          <div className="flex items-center justify-between mb-2.5">
            <button
              aria-label="Ano anterior"
              onClick={() => setYear(y => Math.max(MIN_YEAR, y - 1))}
              disabled={year <= MIN_YEAR}
              className={clsx(
                'bg-transparent border-none px-1.5 py-[2px] rounded text-sm font-bold leading-none',
                year <= MIN_YEAR ? 'text-slate-300 cursor-not-allowed' : 'text-slate-800 cursor-pointer'
              )}
            >‹</button>
            <span className="text-slate-800 text-[13px] font-extrabold tracking-[0.5px]">
              {year}
            </span>
            <button
              aria-label="Próximo ano"
              onClick={() => setYear(y => Math.min(maxYear, y + 1))}
              disabled={year >= maxYear}
              className={clsx(
                'bg-transparent border-none px-1.5 py-[2px] rounded text-sm font-bold leading-none',
                year >= maxYear ? 'text-slate-300 cursor-not-allowed' : 'text-slate-800 cursor-pointer'
              )}
            >›</button>
          </div>

          {/* Month grid */}
          <div className="grid grid-cols-4 gap-1">
            {MESES.map((nome, i) => {
              const m = i + 1
              const ym = `${year}-${String(m).padStart(2, '0')}`
              const disabled = isDisabled(year, m)
              const selected = value === ym

              return (
                <button
                  key={m}
                  aria-label={`${nome} ${year}`}
                  aria-pressed={selected}
                  disabled={disabled}
                  onClick={() => handleSelect(m)}
                  className={clsx(
                    'px-1 py-1.5 border-[1.5px] rounded-lg text-[10px] font-bold transition-colors duration-[120ms]',
                    selected
                      ? 'bg-slate-800 border-slate-800 text-white cursor-pointer'
                      : disabled
                        ? 'bg-slate-100 border-slate-200 text-slate-300 cursor-not-allowed'
                        : 'bg-white border-slate-800 text-slate-800 cursor-pointer hover:bg-blue-100'
                  )}
                >
                  {nome}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export function PeriodFilter({ periodos, onToggle, dadosPorMes, customRange, onCustomRange }) {
  const [multi, setMulti] = useState(false)
  const [showCustom, setShowCustom] = useState(!!(customRange?.start && customRange?.end))
  const [localStart, setLocalStart] = useState(customRange?.start || '')
  const [localEnd, setLocalEnd] = useState(customRange?.end || '')
  const [validationError, setValidationError] = useState(null)
  const debounceRef = useRef(null)

  const isCustomActive = !!(customRange?.start && customRange?.end)

  useEffect(() => {
    setLocalStart(customRange?.start || '')
    setLocalEnd(customRange?.end || '')
    if (!customRange?.start && !customRange?.end) {
      setShowCustom(false)
      setValidationError(null)
    }
  }, [customRange?.start, customRange?.end])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (customRange?.start && customRange?.end) {
      params.set('de', customRange.start)
      params.set('ate', customRange.end)
      params.delete('periodo')
    } else {
      params.delete('de')
      params.delete('ate')
      if (!periodos.includes('todos')) {
        params.set('periodo', periodos.join(','))
      } else {
        params.delete('periodo')
      }
    }
    const qs = params.toString()
    history.replaceState(null, '', qs ? '?' + qs : window.location.pathname)
  }, [customRange, periodos])

  const anosHist = [...new Set(
    (dadosPorMes || [])
      .filter(d => d.tipo_registro === 'historico')
      .map(d => d.competencia?.slice(0, 4))
      .filter(Boolean)
  )].sort()

  const anosComExtras = [...new Set([...anosHist, '2027'])].sort()

  const opcoes = [
    { v: 'todos', l: 'Todos',      grupo: 'base' },
    { v: '6m',    l: 'Últ. 6m',   grupo: 'base' },
    { v: '12m',   l: 'Últ. 12m',  grupo: 'base' },
    ...anosComExtras.map(a => ({ v: a, l: a, grupo: 'ano' })),
    { v: '2028+', l: '2028+',     grupo: 'ano' },
  ]

  const ativo = v => !isCustomActive && periodos.includes(v)

  const applyCustom = useCallback((start, end) => {
    clearTimeout(debounceRef.current)
    if (!start || !end) {
      debounceRef.current = setTimeout(() => {
        if (onCustomRange) onCustomRange({ start: '', end: '' })
        setValidationError(null)
      }, 300)
      return
    }
    if (start > end) {
      setValidationError('Data inicial deve ser anterior à data final')
      clearTimeout(debounceRef.current)
      if (onCustomRange) onCustomRange({ start: '', end: '' })
      return
    }
    setValidationError(null)
    debounceRef.current = setTimeout(() => {
      if (onCustomRange) onCustomRange({ start, end })
    }, 300)
  }, [onCustomRange])

  const handleStartChange = (val) => {
    setLocalStart(val)
    applyCustom(val, localEnd)
  }

  const handleEndChange = (val) => {
    setLocalEnd(val)
    applyCustom(localStart, val)
  }

  const handlePresetClick = (v, grupo) => {
    if (isCustomActive && onCustomRange) {
      onCustomRange({ start: '', end: '' })
      setLocalStart('')
      setLocalEnd('')
      setValidationError(null)
    }
    onToggle(v, grupo === 'ano' ? multi : false)
  }

  const handleCustomButtonClick = () => {
    if (showCustom) {
      setShowCustom(false)
      setLocalStart('')
      setLocalEnd('')
      setValidationError(null)
      if (onCustomRange) onCustomRange({ start: '', end: '' })
    } else {
      setShowCustom(true)
    }
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-slate-800 text-[11px] font-bold uppercase tracking-[0.5px]">
          Período da Tabela
        </span>
        <label
          onClick={e => e.stopPropagation()}
          className="flex items-center gap-1 cursor-pointer select-none"
        >
          <input
            type="checkbox"
            checked={multi}
            onChange={e => { e.stopPropagation(); setMulti(m => !m) }}
            className="w-[13px] h-[13px] cursor-pointer accent-slate-800"
          />
          <span className="text-slate-800 text-[9px] font-bold tracking-[0.4px]">
            Vários
          </span>
        </label>
      </div>

      <div className="flex gap-1.5 flex-wrap items-center">
        {opcoes.map(op => (
          <button
            key={op.v}
            onClick={() => handlePresetClick(op.v, op.grupo)}
            className={clsx(
              'px-3.5 py-1.5 border-2 border-slate-800 rounded-[20px] text-[11px] font-bold cursor-pointer',
              ativo(op.v) ? 'bg-slate-800 text-white' : 'bg-white text-slate-800'
            )}
          >
            {op.l}
          </button>
        ))}
        <button
          onClick={handleCustomButtonClick}
          className={clsx(
            'px-3.5 py-1.5 border-2 border-slate-800 rounded-[20px] text-[11px] font-bold cursor-pointer',
            isCustomActive || showCustom ? 'bg-slate-800 text-white' : 'bg-white text-slate-800'
          )}
        >
          Personalizado
        </button>
      </div>

      {showCustom && (
        <div className="mt-2.5 flex items-center gap-2 flex-wrap">
          <MonthPicker
            label="De"
            value={localStart}
            onChange={handleStartChange}
            maxValue={localEnd || undefined}
          />
          <span className="text-slate-800 text-[11px] font-semibold">→</span>
          <MonthPicker
            label="Até"
            value={localEnd}
            onChange={handleEndChange}
            minValue={localStart || undefined}
            allowFuture
          />
          {validationError && (
            <span className="text-red-500 text-[10px] font-semibold">
              {validationError}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
