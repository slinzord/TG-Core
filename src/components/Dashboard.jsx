import { useEffect, useMemo, useState, useRef, useCallback } from 'react'
import { clsx } from 'clsx'
import {
  BarChart,
  ComposedChart,
  Bar,
  Cell,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LabelList,
  ReferenceLine,
} from 'recharts'
import { MetricCards } from './MetricCards'
import { formatarData, formatarPercentual } from '../utils/dataUtils'
import { getAgingDetalhado } from '../services/dashboardService'

const BRAND = {
  blueDeep: '#002055',
  blueRoyal: '#1A3EB5',
  blueOcean: '#1A6EE8',
  aqua: '#0FE4F5',
  grid: '#D9E4F7',
  text: '#0F2D5E',
}

const GESTOR_SCALE = ['#002055', '#0A316A', '#134278', '#1D5386', '#276495', '#3175A3', '#3B86B2', '#4698C0', '#52A9CF', '#5EBCDD']

// Ícone ⓘ com tooltip nativo (hover para ler memória de cálculo e coluna do BD)
function ColInfo({ tip }) {
  return (
    <span
      title={tip}
      className="ml-1 cursor-help text-slate-400 hover:text-blue-500 transition-colors select-none"
      style={{ fontSize: '9px' }}
    >
      ⓘ
    </span>
  )
}

function SectionLabel({ label, right }) {
  return (
    <div className="flex items-center gap-2.5 mb-3">
      <span className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.8px] whitespace-nowrap">
        {label}
      </span>
      {right && <div className="shrink-0">{right}</div>}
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

// ── Helpers de período para o gráfico de evolução ──────────────────────────

const MESES_ABREV = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']

function labelMesPeriodo(comp) {
  if (!comp || comp.length < 7) return comp
  const [year, mon] = comp.split('-').map(Number)
  return `${MESES_ABREV[mon - 1]}/${String(year).slice(2)}`
}

function addMeses(comp, n) {
  const [year, mon] = comp.split('-').map(Number)
  const total = year * 12 + (mon - 1) + n
  const y = Math.floor(total / 12)
  const m = (total % 12) + 1
  return `${y}-${String(m).padStart(2, '0')}`
}

function addTrimestres(comp, n) {
  // comp: "2024-Q3"
  const [year, q] = comp.replace('Q', '').split('-').map(Number)
  const total = year * 4 + (q - 1) + n
  const y = Math.floor(total / 4)
  const qt = (total % 4) + 1
  return `${y}-Q${qt}`
}

function labelTrimestre(comp) {
  // "2024-Q3" → "Q3/24"
  return comp.replace(/(\d{4})-Q(\d)/, (_, y, q) => `Q${q}/${y.slice(2)}`)
}

// ──────────────────────────────────────────────────────────────────────────

function fmtAbrev(v) {
  if (!v) return ''
  if (v >= 1_000_000_000) return `R$ ${(v / 1_000_000_000).toFixed(1)}B`
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(0)}K`
  return `R$ ${v.toFixed(0)}`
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

// Threshold T1 acumulada por tipologia — usado como meta no gráfico de tipologia.
// "Todos" usa o threshold de Incorporação conforme definição do usuário.
const T1_META_ACUM = { 'Todos': 3, 'Incorporação': 3, 'Urbanismo': 3 }

// Converte o tier do SQL ('TIER 1 - Bom', 'TIER 2 - Atenção', 'TIER 3 - Crítico') para
// o formato curto usado no frontend ('T1', 'T2', 'T3').
function parseTier(sqlTier) {
  if (!sqlTier) return null
  if (sqlTier.startsWith('TIER 1')) return 'T1'
  if (sqlTier.startsWith('TIER 2')) return 'T2'
  if (sqlTier.startsWith('TIER 3')) return 'T3'
  return null
}

// Retorna o pior (maior número) entre dois tiers. Usado quando a tabela não tem
// a coluna consolidada e precisa derivá-la de mensal + acumulada.
function worstTier(a, b) {
  const order = { T3: 3, T2: 2, T1: 1, null: 0 }
  const ta = parseTier(a), tb = parseTier(b)
  if (!ta && !tb) return null
  return (order[ta] ?? 0) >= (order[tb] ?? 0) ? ta : tb
}

// Label com fundo pill semi-transparente — sem stroke nas letras.
// horizontal=false → barra vertical (posição insideBottom)
// horizontal=true  → barra horizontal (posição insideRight)
function PillLabel({ x, y, width, height, value, horizontal = false }) {
  if (!value) return null
  const text  = fmtAbrev(value)
  const fSize = 9
  const padX  = 5
  const padY  = 2
  const pillW = text.length * fSize * 0.58 + padX * 2
  const pillH = fSize + padY * 2

  const cx = horizontal ? x + width - pillW / 2 - 6 : x + width / 2
  const cy = horizontal ? y + height / 2            : y + height - pillH / 2 - 5

  if (horizontal && width < pillW + 14) return null
  if (!horizontal && width < 24)        return null

  return (
    <g>
      <rect
        x={cx - pillW / 2} y={cy - pillH / 2}
        width={pillW}       height={pillH}
        rx={3}
        fill="rgba(0,16,50,0.32)"
      />
      <text
        x={cx} y={cy + fSize / 2 - 0.5}
        textAnchor="middle"
        fill="#ffffff"
        fontSize={fSize}
        fontWeight="700"
      >
        {text}
      </text>
    </g>
  )
}

function TipologiaBarShape(props) {
  const { x, y, width, height, payload } = props
  return (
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
  )
}

function GestorBarShape(props) {
  const { x, y, width, height, payload } = props

  // Tier pill no centro da barra
  const TIER_COLOR = { T1: '#047857 ', T2: '#b45309 ', T3: '#b91c1c  ' }
  const TIER_LABEL = { T1: 'T1', T2: 'T2', T3: 'T3' }
  const tierStr   = payload?.tier
  const tierColor = TIER_COLOR[tierStr]
  const tierLabel = TIER_LABEL[tierStr] || tierStr
  const cy        = y + height / 2
  const pillW     = 48
  const pillH     = 13
  const pillCx    = x + width / 2
  const showPill  = width > 65 && tierStr && tierColor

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
      {showPill && (
        <g>
          <rect
            x={pillCx - pillW / 2}
            y={cy - pillH / 2}
            width={pillW}
            height={pillH}
            rx={4}
            fill={tierColor}
            fillOpacity={0.9}
            stroke="rgba(255,255,255,0.3)"
            strokeWidth={1}
          />
          <text
            x={pillCx}
            y={cy + 3.5}
            textAnchor="middle"
            fontSize={8}
            fontWeight="700"
            fill="#fff"
          >
            {tierLabel}
          </text>
        </g>
      )}
    </g>
  )
}

function SortIndicator({ currentSort, columnKey }) {
  if (currentSort.key !== columnKey) {
    return <span className="ml-1 text-slate-300 text-[9px] opacity-0 group-hover:opacity-100 transition-opacity">⇅</span>
  }
  return (
    <span className="ml-1 text-blue-600 text-[9px]">
      {currentSort.direction === 'asc' ? '▲' : '▼'}
    </span>
  )
}

function TierExplanation() {
  const rows = [
    { tier: 'T1 · Bom',     dot: 'bg-emerald-400', txt: 'text-emerald-700',
      incorp: 'acum. ≤ 3% e mensal ≤ 15%', demais: 'acum. ≤ 3% e mensal ≤ 20%' },
    { tier: 'T2 · Atenção', dot: 'bg-amber-400',   txt: 'text-amber-700',
      incorp: 'acum. ≤ 6% e mensal ≤ 20%', demais: 'acum. ≤ 6% e mensal ≤ 25%' },
    { tier: 'T3 · Crítico', dot: 'bg-red-400',     txt: 'text-red-600',
      incorp: 'acum. > 6% ou mensal > 20%', demais: 'acum. > 6% ou mensal > 25%' },
  ]
  return (
    <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 shadow-sm flex items-start gap-8">
      <div className="flex flex-col gap-1.5">
        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-[0.5px] mb-0.5">Incorporação</span>
        {rows.map(({ tier, dot, txt, incorp }) => (
          <div key={tier} className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${dot} shrink-0`} />
            <span className={`text-[10px] font-semibold ${txt} w-[80px]`}>{tier}</span>
            <span className="text-[9.5px] text-slate-500">{incorp}</span>
          </div>
        ))}
      </div>
      <div className="w-px self-stretch bg-slate-100 shrink-0" />
      <div className="flex flex-col gap-1.5">
        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-[0.5px] mb-0.5">Urbanismo</span>
        {rows.map(({ tier, dot, txt, demais }) => (
          <div key={tier} className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${dot} shrink-0`} />
            <span className={`text-[10px] font-semibold ${txt} w-[80px]`}>{tier}</span>
            <span className="text-[9.5px] text-slate-500">{demais}</span>
          </div>
        ))}
      </div>
      <div className="flex-1" />
      <p className="text-[9px] text-slate-400 self-end text-right leading-relaxed">
        Pior dos dois critérios prevalece<br />
        Tier do gestor = pior resultado entre seus empreendimentos
      </p>
    </div>
  )
}

function TierBadge({ tier }) {
  if (!tier) return <span className="text-slate-300 text-[11px]">–</span>
  const cfg = {
    T1: { cls: 'bg-emerald-100 text-emerald-700 border-emerald-200', label: 'T1 · Bom' },
    T2: { cls: 'bg-amber-100   text-amber-700   border-amber-200',   label: 'T2 · Atenção' },
    T3: { cls: 'bg-red-100     text-red-700     border-red-200',     label: 'T3 · Crítico' },
  }
  const { cls, label } = cfg[tier] ?? cfg.T3
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${cls}`}>
      {label}
    </span>
  )
}

// ── Aging Detalhado: accordion por faixa → clientes ──────────────────────────

// Ordem de severidade das faixas de aging
const AGING_BUCKET_ORDER = ['1-30','0-30','31-60','61-90','91-120','121-180','121+','181+','180+','>180','>120','>90']

const AGING_BUCKET_STYLE = {
  '0-30':    { pill: 'bg-amber-50   text-amber-700  border-amber-200',  header: 'bg-amber-50/60',   dot: '#f59e0b' },
  '1-30':    { pill: 'bg-amber-50   text-amber-700  border-amber-200',  header: 'bg-amber-50/60',   dot: '#f59e0b' },
  '31-60':   { pill: 'bg-orange-50  text-orange-700 border-orange-200', header: 'bg-orange-50/50',  dot: '#f97316' },
  '61-90':   { pill: 'bg-red-50     text-red-600    border-red-200',    header: 'bg-red-50/50',     dot: '#ef4444' },
  '91-120':  { pill: 'bg-red-100    text-red-700    border-red-300',    header: 'bg-red-100/50',    dot: '#dc2626' },
  '121-180': { pill: 'bg-red-200    text-red-800    border-red-400',    header: 'bg-red-100/60',    dot: '#b91c1c' },
  '121+':    { pill: 'bg-red-200    text-red-800    border-red-400',    header: 'bg-red-100/60',    dot: '#b91c1c' },
  '181+':    { pill: 'bg-rose-200   text-rose-900   border-rose-400',   header: 'bg-rose-100/60',   dot: '#9f1239' },
  '180+':    { pill: 'bg-rose-200   text-rose-900   border-rose-400',   header: 'bg-rose-100/60',   dot: '#9f1239' },
  default:   { pill: 'bg-slate-100  text-slate-600  border-slate-200',  header: 'bg-slate-50',      dot: '#94a3b8' },
}

// Storytelling: quem → o que comprou → como está pagando → exposição financeira → status
const AGING_CLIENT_COLS = [
  // ── Quem é o cliente ──
  { keys: ['person_name','nome_cliente','cliente','nome'],                                     label: 'Cliente',          fmt: 'text',   align: 'left',  bold: true  },
  { keys: ['units_descriptions','unit_description','descricao_unidade','unidade','unit'],      label: 'Unidade',          fmt: 'text',   align: 'left'               },
  { keys: ['sale_date','data_venda','data_contrato','data_inicio'],                            label: 'Data Venda',       fmt: 'data',   align: 'left'               },
  { keys: ['sale_id','id_venda','contrato','contract_id','sale_code'],                         label: 'ID Venda',         fmt: 'text',   align: 'left'               },
  // ── Situação das parcelas ──
  { keys: ['total_installments','qtd_parcelas','num_installments','installments_total'],       label: 'Parcelas',         fmt: 'numero', align: 'right'              },
  { keys: ['paid_installments','installments_paid','parcelas_pagas','qtd_pagas'],              label: 'Pagas',            fmt: 'numero', align: 'right'              },
  { keys: ['number_overdue','numer_overdue','parcelas_atraso','overdue_installments'],         label: 'Parcelas Atraso',  fmt: 'numero', align: 'right', hl: 'red'   },
  // ── Exposição financeira ──
  { keys: ['sale_total_amount','valor_total','valor_contrato','total_amount'],                 label: 'Valor Contrato',   fmt: 'moeda',  align: 'right'              },
  { keys: ['total_amount_received','valor_recebido','received_amount'],                        label: 'Recebido',         fmt: 'moeda',  align: 'right', hl: 'green' },
  { keys: ['total_amount_due_sem_financiamento','total_amount_due','valor_em_atraso','due_amount','amount_due','total_due'], label: 'Em Atraso (R$)', fmt: 'moeda', align: 'right', hl: 'red' },
  { keys: ['total_amount_receivable','a_receber','receivable_amount','saldo_a_receber'],       label: 'A Receber',        fmt: 'moeda',  align: 'right'              },
  // ── Status ──
  { keys: ['flag','status','situacao','status_contrato'],                                      label: 'Status',           fmt: 'flag',   align: 'center'             },
]

function _findDbKey(row, keys) {
  for (const k of keys) {
    const found = Object.keys(row).find(c => c.toLowerCase() === k.toLowerCase())
    if (found) return found
  }
  return null
}

function _getVal(row, keys) {
  const key = _findDbKey(row, keys)
  return key ? row[key] : null
}

function _agingBucketOf(row) {
  return _getVal(row, ['aging','faixa_aging','bucket_aging','faixa']) ?? 'Sem Faixa'
}

function _sortBuckets(buckets) {
  return [...buckets].sort((a, b) => {
    const ia = AGING_BUCKET_ORDER.indexOf(a)
    const ib = AGING_BUCKET_ORDER.indexOf(b)
    if (ia !== -1 && ib !== -1) return ia - ib
    if (ia !== -1) return -1
    if (ib !== -1) return 1
    return a.localeCompare(b)
  })
}

function _fmtCell(value, fmt) {
  if (value == null || value === '') return <span className="text-slate-300 text-[11px]">–</span>
  if (fmt === 'moeda') return <span className="tabular-nums">{formatarMoeda(value)}</span>
  if (fmt === 'numero') return <span className="tabular-nums">{typeof value === 'number' ? value.toLocaleString('pt-BR') : value}</span>
  if (fmt === 'data') {
    const s = String(value).slice(0, 10)
    return (!s || s === 'None') ? <span className="text-slate-300 text-[11px]">–</span> : s
  }
  if (fmt === 'flag') {
    const label = String(value)
    const upper = label.toUpperCase()
    const cls = upper.includes('DISTRAT') ? 'bg-slate-100 text-slate-500 border-slate-200'
      : upper.includes('CANCEL')          ? 'bg-slate-100 text-slate-500 border-slate-200'
      : upper.includes('ATIV')            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : 'bg-blue-50 text-blue-600 border-blue-200'
    return <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold border ${cls}`}>{label}</span>
  }
  return <span className="text-[11px]">{String(value)}</span>
}

function AgingDetalhadoTable({ data }) {
  const [openBucket, setOpenBucket] = useState(null)
  if (!data?.length) return null

  const sampleRow = data[0]

  // Descobre quais colunas existem no retorno real do banco
  const activeCols = AGING_CLIENT_COLS
    .map(def => ({ ...def, dbKey: _findDbKey(sampleRow, def.keys) }))
    .filter(c => c.dbKey !== null)

  // Chaves para os totais do cabeçalho de cada faixa
  const dueKey      = _findDbKey(sampleRow, ['total_amount_due_sem_financiamento','total_amount_due','valor_em_atraso','due_amount','amount_due','total_due'])
  const receivedKey = _findDbKey(sampleRow, ['total_amount_received','valor_recebido','received_amount'])

  // Agrupamento por faixa
  const groups = {}
  data.forEach(row => {
    const b = _agingBucketOf(row)
    if (!groups[b]) groups[b] = []
    groups[b].push(row)
  })
  const sortedBuckets = _sortBuckets(Object.keys(groups))

  return (
    <div className="divide-y divide-slate-100">
      {sortedBuckets.map(bucket => {
        const rows    = groups[bucket]
        const isOpen  = openBucket === bucket
        const style   = AGING_BUCKET_STYLE[bucket] ?? AGING_BUCKET_STYLE.default
        const totalDue      = dueKey      ? rows.reduce((s, r) => s + (Number(r[dueKey])      || 0), 0) : null
        const totalReceived = receivedKey ? rows.reduce((s, r) => s + (Number(r[receivedKey]) || 0), 0) : null

        return (
          <div key={bucket}>

            {/* ── Cabeçalho da faixa (clicável) ── */}
            <button
              onClick={() => setOpenBucket(isOpen ? null : bucket)}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer border-none transition-colors ${isOpen ? style.header : 'bg-white hover:bg-slate-50/70'}`}
            >
              {/* Dot de cor */}
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: style.dot }} />

              {/* Pill faixa */}
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${style.pill} shrink-0 min-w-[68px] justify-center`}>
                {bucket}
              </span>

              {/* Contagem */}
              <span className="text-[12px] font-semibold text-slate-700">
                {rows.length} {rows.length === 1 ? 'cliente' : 'clientes'}
              </span>

              {totalDue != null && (
                <>
                  <span className="text-slate-200 select-none">·</span>
                  <span className="text-[12px] font-semibold text-red-600">{formatarMoeda(totalDue)} em atraso</span>
                </>
              )}
              {totalReceived != null && (
                <>
                  <span className="text-slate-200 select-none">·</span>
                  <span className="text-[11px] text-slate-400">{formatarMoeda(totalReceived)} recebido</span>
                </>
              )}

              {/* Chevron */}
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none"
                className={`ml-auto shrink-0 transition-transform duration-200 text-slate-400 ${isOpen ? 'rotate-90' : ''}`}>
                <path d="M4.5 2L8.5 6L4.5 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            {/* ── Tabela de clientes da faixa ── */}
            {isOpen && (
              <div className="border-t border-slate-100 overflow-x-auto" style={{ animation: 'agingFadeIn 0.12s ease-out' }}>
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-slate-100/70 sticky top-0 z-10">
                      {activeCols.map(col => (
                        <th key={col.dbKey}
                          className={`px-3 py-2 text-[10px] font-bold text-slate-400 uppercase tracking-[0.5px] whitespace-nowrap text-${col.align}`}>
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, idx) => (
                      <tr key={idx}
                        className={idx % 2 === 0 ? 'bg-white hover:bg-blue-50/30' : 'bg-slate-50/50 hover:bg-blue-50/30'}
                        style={{ transition: 'background 0.08s' }}>
                        {activeCols.map(col => {
                          const val = row[col.dbKey]
                          const extra = col.hl === 'red'   && val > 0  ? 'text-red-600 font-semibold'
                                      : col.hl === 'green'             ? 'text-emerald-700'
                                      : col.bold                       ? 'font-semibold text-slate-800'
                                      : 'text-slate-600'
                          return (
                            <td key={col.dbKey}
                              className={`px-3 py-2.5 text-[11px] whitespace-nowrap text-${col.align} ${extra}`}>
                              {_fmtCell(val, col.fmt)}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function Dashboard({ data }) {
  const { dadosBrutos, dadosEstruturaisBrutos, metricas, handlers, filtros } = data

  // Deduplica por (empreendimento, competencia) mantendo snapshot_date mais recente.
  // A tabela física pode ter múltiplos snapshots por mês; sem isso u12 e médias ficam inflados.
  const dadosEstruturais = useMemo(() => {
    const snap = {}
    ;(dadosEstruturaisBrutos || []).forEach((r) => {
      if (!r.nome_empreendimento || !r.competencia) return
      const key = `${r.nome_empreendimento}||${r.competencia}`
      if (!snap[key] || (r.snapshot_date ?? '') > (snap[key].snapshot_date ?? '')) snap[key] = r
    })
    return Object.values(snap)
  }, [dadosEstruturaisBrutos])

  useEffect(() => {
    handlers.limparFiltros()
  }, [handlers])

  // Estado para ordenação da tabela (Padrão: Inadimp. U12M decrescente)
  const [sortConfig, setSortConfig] = useState({ key: 'mediaU12m', direction: 'desc' })

  // Sticky cards
  const sentinelRef = useRef(null)
  const [cardsSticky, setCardsSticky] = useState(false)
  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    const obs = new IntersectionObserver(([entry]) => setCardsSticky(!entry.isIntersecting), { threshold: 0 })
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  // Ctrl key tracker para multi-seleção
  const ctrlRef = useRef(false)
  useEffect(() => {
    const down = (e) => { if (e.key === 'Control') ctrlRef.current = true }
    const up   = (e) => { if (e.key === 'Control') ctrlRef.current = false }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup',   up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])

  // Seleção local de gestor (visual apenas — sem filtro global)
  const [localGestorSel, setLocalGestorSel] = useState([])
  // Seleção local de tier (filtra gráficos + tabela + cards via hook)
  const [localTierSel, setLocalTierSel] = useState([])
  // Análise textual gerada pelo backend
  const [analise, setAnalise] = useState(null)   // { texto, fonte }
  const [analiseLoading, setAnaliseLoading] = useState(false)
  const [analiseMinimized, setAnaliseMinimized] = useState(false)
  const [periodoEvolucao, setPeriodoEvolucao] = useState('mensal')
  // Alternância global: 'acum' = inadimplência acumulada (padrão) | 'mes' = inadimplência mensal
  const [modoVis, setModoVis] = useState('acum')

  // ── Drill-down: Aging Detalhado por Empreendimento ────────────────────────
  const [agingDrilldownEmp, setAgingDrilldownEmp]             = useState(null)
  const [agingDrilldownProjectId, setAgingDrilldownProjectId] = useState(null)
  const [agingDrilldownComp, setAgingDrilldownComp]           = useState(null)
  const [agingDrilldownData, setAgingDrilldownData]           = useState([])
  const [agingDrilldownLoading, setAgingDrilldownLoading]     = useState(false)
  const [agingDrilldownError, setAgingDrilldownError]         = useState(null)
  const agingPanelRef = useRef(null)

  const handleAgingDrilldown = useCallback(async (empNome, projectId, competencia) => {
    if (agingDrilldownEmp === empNome) {
      setAgingDrilldownEmp(null)
      setAgingDrilldownProjectId(null)
      setAgingDrilldownComp(null)
      setAgingDrilldownData([])
      return
    }
    console.log('[AgingDrilldown] emp:', empNome, '| project_id:', projectId, '| competencia:', competencia)

    setAgingDrilldownEmp(empNome)
    setAgingDrilldownProjectId(projectId)
    setAgingDrilldownComp(competencia || null)
    setAgingDrilldownData([])
    setAgingDrilldownLoading(true)
    setAgingDrilldownError(null)

    if (!projectId) {
      setAgingDrilldownLoading(false)
      setAgingDrilldownError('project_id não encontrado neste empreendimento. Verifique se a coluna project_id existe em tb_inadimplencia_fisica_financiamento.')
      return
    }

    try {
      const result = await getAgingDetalhado(projectId, competencia)
      setAgingDrilldownData(result)
    } catch (err) {
      setAgingDrilldownError(err.message || 'Erro ao carregar dados')
    } finally {
      setAgingDrilldownLoading(false)
    }
  }, [agingDrilldownEmp])

  // Scroll suave até o painel quando ele abre
  useEffect(() => {
    if (agingDrilldownEmp && agingPanelRef.current) {
      setTimeout(() => agingPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80)
    }
  }, [agingDrilldownEmp])

  // Nomes dos campos que variam conforme modoVis — usados em todos os cálculos de gráficos/tabela
  const fValor    = modoVis === 'acum' ? 'inadimplencia_acumulada_valor' : 'inadimplencia_mes_valor'
  const fBase     = modoVis === 'acum' ? 'vencimento_acumulado_base'     : 'vencimento_mes_base'
  const fPct      = modoVis === 'acum' ? 'inadimplencia_acumulada_pct'   : 'inadimplencia_mes_pct'
  const fU12m     = modoVis === 'acum' ? 'media_u12m_acumulada_pct_pond' : 'media_u12m_mensal_pct_pond'
  const fTier     = modoVis === 'acum' ? 'tier_empreendimento_acumulada' : 'tier_empreendimento_mensal'
  const fTierGest = modoVis === 'acum' ? 'tier_gestor_acumulada'         : 'tier_gestor_mensal'
  const fRanking  = modoVis === 'acum' ? 'ranking_vertical_acumulada'    : 'ranking_vertical_mensal'

  // Set de empreendimentos dos tiers selecionados — sem dependência de snapshotTipologiaBase
  const tierEmpSet = useMemo(() => {
    if (!localTierSel.length) return null
    const latestByEmp = {}
    dadosEstruturais.forEach(r => {
      const k = r.nome_empreendimento
      if (!k) return
      if (!latestByEmp[k] || r.competencia > latestByEmp[k].competencia) latestByEmp[k] = r
    })
    const set = new Set()
    Object.values(latestByEmp).forEach(r => {
      const t = parseTier(r[fTier]) ?? worstTier(r.tier_empreendimento_mensal, r.tier_empreendimento_acumulada)
      if (localTierSel.includes(t)) set.add(r.nome_empreendimento)
    })
    return set
  }, [dadosEstruturais, localTierSel, fTier])

  // Sincroniza tier → hook: afeta metricas (cards) via dadosFiltrados
  useEffect(() => {
    handlers.setTierEmps(tierEmpSet ? [...tierEmpSet] : [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tierEmpSet])

  // ESC limpa todas as seleções (tipologias + empreendimentos + gestor + tier)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (agingDrilldownEmp) {
          setAgingDrilldownEmp(null)
          setAgingDrilldownProjectId(null)
          setAgingDrilldownComp(null)
          setAgingDrilldownData([])
          return
        }
        if (filtros.tipologias.length > 0) handlers.toggleTipologia(null, false)
        if (filtros.empreendimentos.length > 0) handlers.toggleEmpreendimento(null, false)
        if (localGestorSel.length > 0) {
          setLocalGestorSel([])
          handlers.toggleGestor(null, false)
        }
        if (localTierSel.length > 0) setLocalTierSel([])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [filtros.tipologias, filtros.empreendimentos, localGestorSel, localTierSel, handlers, agingDrilldownEmp])

  const estruturalBase = useMemo(() => {
    return dadosEstruturais.filter((r) => {
      if (!r.competencia) return false
      if (filtros.tipologias.length && !filtros.tipologias.includes(tipologiaOf(r))) return false
      if (filtros.gestores.length && !filtros.gestores.includes(r.gestor)) return false
      if (filtros.clusters.length && !filtros.clusters.includes(r.cluster)) return false
      if (filtros.empreendimentos.length && !filtros.empreendimentos.includes(r.nome_empreendimento)) return false
      if (tierEmpSet && !tierEmpSet.has(r.nome_empreendimento)) return false
      return true
    })
  }, [dadosEstruturais, filtros.tipologias, filtros.gestores, filtros.clusters, filtros.empreendimentos, tierEmpSet])

  // tipologiaRows NÃO filtra por gestor: o gráfico de tipologias sempre mostra todas as barras.
  // O realce visual é feito via gestorTipologias (dimming), não ocultando as demais.
  const tipologiaRows = useMemo(() => {
    return dadosEstruturais.filter((r) => {
      if (!r.competencia) return false
      if (filtros.clusters.length && !filtros.clusters.includes(r.cluster)) return false
      if (filtros.empreendimentos.length && !filtros.empreendimentos.includes(r.nome_empreendimento)) return false
      if (tierEmpSet && !tierEmpSet.has(r.nome_empreendimento)) return false
      return true
    })
  }, [dadosEstruturais, filtros.clusters, filtros.empreendimentos, tierEmpSet])

  const gestorRows = useMemo(() => {
    return dadosEstruturais.filter((r) => {
      if (!r.competencia) return false
      if (filtros.tipologias.length && !filtros.tipologias.includes(tipologiaOf(r))) return false
      if (filtros.clusters.length && !filtros.clusters.includes(r.cluster)) return false
      if (filtros.empreendimentos.length && !filtros.empreendimentos.includes(r.nome_empreendimento)) return false
      if (tierEmpSet && !tierEmpSet.has(r.nome_empreendimento)) return false
      return true
    })
  }, [dadosEstruturais, filtros.tipologias, filtros.clusters, filtros.empreendimentos, tierEmpSet])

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

  // Tipologias que pertencem ao(s) gestor(es) selecionados localmente
  const gestorTipologias = useMemo(() => {
    if (!localGestorSel.length) return null
    const tips = new Set()
    estruturalBase.forEach(r => {
      if (localGestorSel.includes(r.gestor)) tips.add(tipologiaOf(r))
    })
    return tips
  }, [localGestorSel, estruturalBase])

  // Utilitário SUM/SUM: % ponderada para um grupo de linhas
  const pctPondGrupo = (rows) => {
    let inadAcum = 0, venc = 0
    rows.forEach((r) => {
      inadAcum += r[fValor] ?? 0
      venc     += r[fBase]  ?? 0
    })
    return venc > 0 ? (inadAcum / venc) * 100 : null
  }

  // mediaTipologia: % ponderada histórica = SUM/SUM por competencia, depois média dos meses
  const mediaTipologia = useMemo(() => {
    const GRUPOS = ['Todos', 'Incorporação', 'Urbanismo']
    const byCompGrupo = {}
    tipologiaRows.forEach((r) => {
      const c = r.competencia
      const t = normalizeText(tipologiaOf(r))
      const grupos = ['Todos']
      if (t.includes('incorporacao')) grupos.push('Incorporação')
      if (t.includes('urbanismo'))    grupos.push('Urbanismo')
      grupos.forEach((g) => {
        const k = `${g}||${c}`
        if (!byCompGrupo[k]) byCompGrupo[k] = { inadAcum: 0, venc: 0 }
        byCompGrupo[k].inadAcum += r[fValor] ?? 0
        byCompGrupo[k].venc     += r[fBase]  ?? 0
      })
    })
    const result = {}
    GRUPOS.forEach((g) => {
      const vals = Object.entries(byCompGrupo)
        .filter(([k]) => k.startsWith(`${g}||`))
        .map(([, d]) => d.venc > 0 ? (d.inadAcum / d.venc) * 100 : null)
        .filter((v) => v != null)
      result[g] = media(vals)
    })
    return result
  }, [tipologiaRows, modoVis])

  // tipologiaChartData: % ponderada do último competencia (SUM/SUM por tipologia)
  const tipologiaChartData = useMemo(() => {
    const seed = {
      Todos:        { label: 'Todos',        rows: [], cor: BRAND.blueDeep },
      'Incorporação': { label: 'Incorporação', rows: [], cor: BRAND.blueRoyal },
      Urbanismo:    { label: 'Urbanismo',    rows: [], cor: BRAND.blueOcean },
    }
    snapshotTipologiaBase.forEach((r) => {
      const t = normalizeText(tipologiaOf(r))
      seed.Todos.rows.push(r)
      if (t.includes('incorporacao')) seed['Incorporação'].rows.push(r)
      if (t.includes('urbanismo'))    seed.Urbanismo.rows.push(r)
    })
    return Object.values(seed).map((s) => ({
      label:      s.label,
      cor:        s.cor,
      percentual: pctPondGrupo(s.rows),
      valor:      s.rows.reduce((sum, r) => sum + (r[fValor] ?? 0), 0),
      meta:       T1_META_ACUM[s.label] ?? 3,
      ativo: gestorTipologias
        ? gestorTipologias.has(s.label)
        : s.label === 'Todos' ? filtros.tipologias.length === 0 : filtros.tipologias.includes(s.label),
    }))
  }, [snapshotTipologiaBase, mediaTipologia, filtros.tipologias, gestorTipologias, modoVis])

  // Snapshot para o gráfico de tier — igual a snapshotTipologiaBase mas SEM o filtro tierEmpSet,
  // evitando que o gráfico de tier se auto-filtre ao ser clicado.
  const snapshotForTierChart = useMemo(() => {
    const rows = dadosEstruturais.filter((r) => {
      if (!r.competencia) return false
      if (filtros.clusters.length && !filtros.clusters.includes(r.cluster)) return false
      if (filtros.empreendimentos.length && !filtros.empreendimentos.includes(r.nome_empreendimento)) return false
      return true
    })
    if (!rows.length) return []
    const comp = [...new Set(rows.map((r) => r.competencia))].sort().at(-1)
    return rows.filter((r) => r.competencia === comp)
  }, [dadosEstruturais, filtros.clusters, filtros.empreendimentos])

  // tierChartData: % acumulada ponderada e valor em aberto agrupados por tier do empreendimento
  const tierChartData = useMemo(() => {
    const TIERS = [
      { tier: 'T1', label: 'T1 · Bom',     cor: '#047857' },
      { tier: 'T2', label: 'T2 · Atenção', cor: '#b45309' },
      { tier: 'T3', label: 'T3 · Crítico', cor: '#b91c1c' },
    ]
    const acc = {}
    TIERS.forEach(({ tier }) => { acc[tier] = { inadAcum: 0, venc: 0 } })
    snapshotForTierChart.forEach((r) => {
      const t = parseTier(r[fTier]) ?? worstTier(r.tier_empreendimento_mensal, r.tier_empreendimento_acumulada)
      if (!t || !acc[t]) return
      acc[t].inadAcum += r[fValor] ?? 0
      acc[t].venc     += r[fBase]  ?? 0
    })
    return TIERS.map(({ tier, label, cor }) => ({
      label,
      tier,
      cor,
      percentual: acc[tier].venc > 0 ? (acc[tier].inadAcum / acc[tier].venc) * 100 : 0,
      valor:      acc[tier].inadAcum,
      ativo:      localTierSel.length === 0 || localTierSel.includes(tier),
    }))
  }, [snapshotForTierChart, localTierSel, modoVis])

  // gestorChartData: % ponderada do último comp (SUM/SUM) + média histórica SUM/SUM por gestor
  const gestorChartData = useMemo(() => {
    // Snapshot: SUM/SUM por gestor
    const accGest = {}
    snapshotGestorBase.forEach((r) => {
      const g = r.gestor || 'Sem gestor'
      if (!accGest[g]) accGest[g] = { inadAcum: 0, venc: 0 }
      accGest[g].inadAcum += r[fValor] ?? 0
      accGest[g].venc     += r[fBase]  ?? 0
    })
    // Tier do gestor: usa tier_gestor_acumulada (critério acumulado do portfólio do gestor)
  const tierByGest = {}
  snapshotGestorBase.forEach((r) => {
    const g = r.gestor || 'Sem gestor'
    if (!tierByGest[g]) tierByGest[g] = parseTier(r[fTierGest])
  })

  // Histórico: SUM/SUM por (gestor, competencia) → avg dos meses
    const histByGestComp = {}
    gestorRows.forEach((r) => {
      const g = r.gestor || 'Sem gestor'
      const c = r.competencia
      const k = `${g}||${c}`
      if (!histByGestComp[k]) histByGestComp[k] = { g, inadAcum: 0, venc: 0 }
      histByGestComp[k].inadAcum += r[fValor] ?? 0
      histByGestComp[k].venc     += r[fBase]  ?? 0
    })
    const histMedia = {}
    Object.values(histByGestComp).forEach(({ g, inadAcum, venc }) => {
      if (!histMedia[g]) histMedia[g] = []
      if (venc > 0) histMedia[g].push((inadAcum / venc) * 100)
    })

    return Object.entries(accGest)
      .map(([gestor, d]) => {
        return {
          gestor,
          percentual: d.venc > 0 ? (d.inadAcum / d.venc) * 100 : null,
          valor:      d.inadAcum,
          media:      media(histMedia[gestor] || []),
          ativo:      localGestorSel.includes(gestor),
          tier:       tierByGest[gestor] ?? null,
        }
      })
      .sort((a, b) => (b.percentual ?? 0) - (a.percentual ?? 0))
      .slice(0, 10)
      .map((r, i) => ({ ...r, corEscala: GESTOR_SCALE[Math.min(i, GESTOR_SCALE.length - 1)] }))
  }, [snapshotGestorBase, gestorRows, localGestorSel, modoVis])

  // Base da tabela: filtra tipologia/gestor/cluster (globais) + localGestorSel do gráfico,
  // mas NÃO filtra por empreendimento — para não sumir linhas ao marcar checkboxes
  const empreendimentosTableBase = useMemo(() => {
    return dadosEstruturais.filter((r) => {
      if (!r.competencia) return false
      if (filtros.tipologias.length && !filtros.tipologias.includes(tipologiaOf(r))) return false
      if (filtros.gestores.length  && !filtros.gestores.includes(r.gestor))          return false
      if (filtros.clusters.length  && !filtros.clusters.includes(r.cluster))         return false
      if (localGestorSel.length    && !localGestorSel.includes(r.gestor))            return false
      return true
    })
  }, [dadosEstruturais, filtros.tipologias, filtros.gestores, filtros.clusters, localGestorSel])

  const empreendimentosRows = useMemo(() => {
    const byEmp = {}
    empreendimentosTableBase.forEach((r) => {
      const k = r.nome_empreendimento || 'Sem empreendimento'
      if (!byEmp[k]) byEmp[k] = []
      byEmp[k].push(r)
    })
    const rows = Object.entries(byEmp).map(([nome, rows]) => {
      const ord = [...rows].sort((a, b) => (a.competencia < b.competencia ? -1 : 1))
      const ult = ord[ord.length - 1]
      const u12 = ord.slice(-12)
      return {
        nome,
        projectId:   ult?.project_id ?? null,
        competencia: ult?.competencia ?? null,
        tipologia: tipologiaOf(ult),
        gestor: ult?.gestor || '-',
        mediaU12m: media(u12.map((r) => asPct(r[fU12m] ?? r[fPct]))),
        atual: asPct(ult?.[fPct]),
        valor: ult?.[fValor] ?? 0,
        tendencia: ult?.tendencia_mensal || '-',
        ranking: ult?.[fRanking] ?? null,
        tier: parseTier(ult?.[fTier]) ?? worstTier(ult?.tier_empreendimento_mensal, ult?.tier_empreendimento_acumulada),
      }
    })
    const sorted = rows.sort((a, b) => {
      const valA = a[sortConfig.key]
      const valB = b[sortConfig.key]
      if (valA === valB) return 0
      if (valA === null || valA === undefined) return 1
      if (valB === null || valB === undefined) return -1
      if (typeof valA === 'string') {
        return sortConfig.direction === 'asc'
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA)
      }
      return sortConfig.direction === 'asc' ? valA - valB : valB - valA
    })
    return localTierSel.length ? sorted.filter(r => localTierSel.includes(r.tier)) : sorted
  }, [empreendimentosTableBase, sortConfig, localTierSel, modoVis])


  // ── Evolução mensal/trimestral da inadimplência acumulada ─────────────────
  const evolucaoChartData = useMemo(() => {
    // 1. Agrega por competência (YYYY-MM)
    const byComp = {}
    estruturalBase.forEach((r) => {
      const comp = (r.competencia || '').slice(0, 7)
      if (comp.length < 7) return
      if (!byComp[comp]) byComp[comp] = { valor: 0, base: 0 }
      byComp[comp].valor += r[fValor] ?? 0
      byComp[comp].base  += r[fBase]  ?? 0
    })

    // Lookup completo (todos os meses, incluindo anteriores a fev/24) para servir o YoY
    const yoyMensal = Object.fromEntries(
      Object.entries(byComp).map(([comp, d]) => [
        comp,
        { pct: d.base > 0 ? (d.valor / d.base) * 100 : null, valor: d.valor },
      ])
    )
    // Trimestral YoY: pct = SUM/SUM (média ponderada), valor = média mensal do trimestre
    const yoyTrimestral = {}
    Object.entries(byComp)
      .sort(([a], [b]) => a.localeCompare(b))
      .forEach(([comp, d]) => {
        const [year, mon] = comp.split('-').map(Number)
        const key = `${year}-Q${Math.ceil(mon / 3)}`
        if (!yoyTrimestral[key]) yoyTrimestral[key] = { pctValor: 0, pctBase: 0, n: 0 }
        yoyTrimestral[key].pctValor += d.valor
        yoyTrimestral[key].pctBase  += d.base
        yoyTrimestral[key].n        += 1
      })
    Object.keys(yoyTrimestral).forEach((k) => {
      const d = yoyTrimestral[k]
      yoyTrimestral[k].pct   = d.pctBase > 0 ? (d.pctValor / d.pctBase) * 100 : null
      yoyTrimestral[k].valor = d.n > 0 ? d.pctValor / d.n : 0
    })

    // Exibe apenas a partir de fev/24
    const mesesRaw = Object.entries(byComp)
      .sort(([a], [b]) => a.localeCompare(b))
      .filter(([comp]) => comp >= '2024-02')
      .map(([comp, d]) => ({
        comp,
        valor: d.valor,
        base:  d.base,
        pct:   d.base > 0 ? (d.valor / d.base) * 100 : null,
      }))

    // 2. Mensal ou trimestral
    let periodos
    if (periodoEvolucao === 'mensal') {
      periodos = mesesRaw.map((m) => ({ ...m, label: labelMesPeriodo(m.comp) }))
    } else {
      // Trimestral: pct = SUM/SUM (média ponderada), valor = média mensal do trimestre
      const byQ = {}
      mesesRaw.forEach((m) => {
        const [year, mon] = m.comp.split('-').map(Number)
        const key = `${year}-Q${Math.ceil(mon / 3)}`
        if (!byQ[key]) byQ[key] = { pctValor: 0, pctBase: 0, n: 0 }
        byQ[key].pctValor += m.valor
        byQ[key].pctBase  += m.base
        byQ[key].n        += 1
      })
      periodos = Object.entries(byQ)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, d]) => ({
          comp:  key,
          label: labelTrimestre(key),
          valor: d.n > 0 ? d.pctValor / d.n : 0,                        // média mensal em aberto
          base:  d.pctBase,
          pct:   d.pctBase > 0 ? (d.pctValor / d.pctBase) * 100 : null, // SUM/SUM ponderado
        }))
    }

    // 3. Lookup dos períodos visíveis (para projeção)
    const compToPct = Object.fromEntries(periodos.map((p) => [p.comp, p.pct]))

    const periodoComYoY = periodos.map((p) => {
      const yoyComp = periodoEvolucao === 'mensal'
        ? (() => { const [y, m] = p.comp.split('-'); return `${Number(y) - 1}-${m}` })()
        : (() => { const [y, q] = p.comp.split('-Q'); return `${Number(y) - 1}-Q${q}` })()
      // usa os mapas históricos completos (incluem dados anteriores a fev/24)
      const yoySrc = periodoEvolucao === 'mensal' ? yoyMensal[yoyComp] : yoyTrimestral[yoyComp]
      return {
        ...p,
        valorYoY: yoySrc?.valor ?? null,
        pctYoY:   yoySrc?.pct   ?? null,
      }
    })

    // 4. Projeção linear (6 meses / 2 trimestres) sobre janela dos últimos 12 períodos
    const nProj    = periodoEvolucao === 'mensal' ? 6 : 2
    const historicos = periodoComYoY.filter((p) => p.pct != null)
    const janela   = historicos.slice(-12)
    let projecoes  = []

    if (janela.length >= 3) {
      const pcts  = janela.map((p) => p.pct)
      const n     = pcts.length
      const sumX  = pcts.reduce((s, _, i) => s + i, 0)
      const sumY  = pcts.reduce((s, v) => s + v, 0)
      const sumXY = pcts.reduce((s, v, i) => s + i * v, 0)
      const sumXX = pcts.reduce((s, _, i) => s + i * i, 0)
      const den   = n * sumXX - sumX * sumX
      const slope = den === 0 ? 0 : (n * sumXY - sumX * sumY) / den
      const intercept = (sumY - slope * sumX) / n

      const lastComp = historicos[historicos.length - 1].comp

      for (let i = 1; i <= nProj; i++) {
        const projPct  = Math.max(0, intercept + slope * (n - 1 + i))
        const projComp = periodoEvolucao === 'mensal'
          ? addMeses(lastComp, i)
          : addTrimestres(lastComp, i)
        const projLabel = periodoEvolucao === 'mensal'
          ? `${labelMesPeriodo(projComp)} ▸`
          : `${labelTrimestre(projComp)} ▸`

        // referência YoY para o período projetado
        const yoyProjComp = periodoEvolucao === 'mensal'
          ? (() => { const [y, m] = projComp.split('-'); return `${Number(y) - 1}-${m}` })()
          : (() => { const [y, q] = projComp.split('-Q'); return `${Number(y) - 1}-Q${q}` })()

        projecoes.push({
          comp:        projComp,
          label:       projLabel,
          valor:       null,
          valorYoY:    null,
          pctHistorico: null,
          pctProjetado: projPct,
          pctYoY:      compToPct[yoyProjComp] ?? null,
          projetado:   true,
        })
      }
    }

    // 5. Separa linha histórica de projetada (duas series para estilo diferente)
    const lastHistIdx = periodoComYoY.length - 1
    const dados = periodoComYoY.map((p, i) => ({
      ...p,
      pctHistorico: p.pct,
      // ancora a linha de projeção no último ponto histórico para conectar
      pctProjetado: i === lastHistIdx ? p.pct : null,
      projetado:    false,
    }))

    return [...dados, ...projecoes]
  }, [estruturalBase, periodoEvolucao, modoVis])

  const primeiroProjetado = useMemo(() => {
    const idx = evolucaoChartData.findIndex((d) => d.projetado)
    return idx >= 0 ? evolucaoChartData[idx].label : null
  }, [evolucaoChartData])

  const handleTipologiaClick = (row) => {
    if (!row) return
    if (row.label === 'Todos') return handlers.toggleTipologia(null, false)
    handlers.toggleTipologia(row.label, ctrlRef.current)
  }

  const handleGestorClick = (row) => {
    if (!row?.gestor) return
    const multi = ctrlRef.current
    // Atualiza seleção local (dimming tipologias + filtro da tabela)
    setLocalGestorSel(prev => {
      if (!multi) return prev.length === 1 && prev[0] === row.gestor ? [] : [row.gestor]
      return prev.includes(row.gestor) ? prev.filter(g => g !== row.gestor) : [...prev, row.gestor]
    })
    // Atualiza filtro global para que os cards de indicadores sejam recalculados
    handlers.toggleGestor(row.gestor, multi)
  }

  const handleTierClick = (entry) => {
    if (!entry?.tier) return
    const multi = ctrlRef.current
    setLocalTierSel(prev => {
      if (!multi) return prev.length === 1 && prev[0] === entry.tier ? [] : [entry.tier]
      return prev.includes(entry.tier) ? prev.filter(t => t !== entry.tier) : [...prev, entry.tier]
    })
  }

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc',
    }))
  }

  const gerarAnalise = async () => {
    setAnaliseLoading(true)
    setAnalise(null)
    setAnaliseMinimized(false)
    const tierCounts = { T1: 0, T2: 0, T3: 0 }
    empreendimentosRows.forEach((r) => { if (r.tier) tierCounts[r.tier] = (tierCounts[r.tier] || 0) + 1 })
    const totalInadimplValor = empreendimentosRows.reduce((s, r) => s + (r.valor || 0), 0)
    const payload = {
      filtros: {
        tipologia:      filtros.tipologias[0]     ?? null,
        gestor:         filtros.gestores[0]        ?? null,
        cluster:        filtros.clusters[0]        ?? null,
        empreendimento: filtros.empreendimentos[0] ?? null,
      },
      metricas: {
        inadimplencia_acumulada_pct: metricas?.inadimplenciaAcumulada ?? 0,
        total_inadimplencia_valor:   totalInadimplValor,
      },
      tiers: tierCounts,
      gestores: gestorChartData.map((g) => ({ gestor: g.gestor, percentual: g.percentual })),
      empreendimentos: empreendimentosRows.map((r) => ({
        nome:   r.nome,
        tier:   r.tier,
        atual:  r.atual,
        gestor: r.gestor,
      })),
      total_empreendimentos: empreendimentosRows.length,
      meta_acum_pct: 3.0,
    }
    try {
      const res = await fetch('/api/dashboard/analise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      setAnalise(data)
    } catch {
      setAnalise({ texto: 'Erro ao gerar análise. Verifique a conexão com o backend.', fonte: 'erro', positivos: [], negativos: [] })
    } finally {
      setAnaliseLoading(false)
    }
  }
  const competenciaReferenciaDash = metricas?.competenciaReferenciaDashboard || metricas?.competenciaFechamento || metricas?.competenciaUltimo

  return (
    <div className="text-slate-900 px-8 py-9">
      <div className="max-w-[1600px] mx-auto">
        <header className="mb-7">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-[22px] font-bold m-0 mb-1 text-slate-900 tracking-tight">Resumo Carteira</h1>
              <p className="text-slate-500 text-[13px] m-0">Visão executiva da carteira e inadimplência</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={gerarAnalise}
                disabled={analiseLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[#1A3EB5] text-white hover:bg-[#002055] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm cursor-pointer"
              >
                {analiseLoading ? (
                  <>
                    <span className="inline-block w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Analisando...
                  </>
                ) : (
                  '✦ Gerar análise'
                )}
              </button>
              {competenciaReferenciaDash && (
                <div className="px-4 py-2 bg-slate-100 rounded-lg border border-slate-200 text-right">
                  <div className="text-slate-400 text-[9px] font-bold uppercase tracking-[0.6px]">Fechamento</div>
                  <div className="text-slate-900 text-lg font-extrabold tracking-tight">
                    {formatarData(competenciaReferenciaDash)}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <SectionLabel
          label="Indicadores Estruturais"
          right={
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-[0.5px]">Visão</span>
              <div className="inline-flex rounded-lg overflow-hidden border border-slate-200 text-[11px] font-semibold">
                <button
                  onClick={() => setModoVis('acum')}
                  className={clsx(
                    'px-3 py-1.5 transition-colors cursor-pointer',
                    modoVis === 'acum' ? 'bg-[#1A3EB5] text-white' : 'bg-white text-slate-500 hover:bg-slate-50'
                  )}
                >Acumulada</button>
                <button
                  onClick={() => setModoVis('mes')}
                  className={clsx(
                    'px-3 py-1.5 border-l border-slate-200 transition-colors cursor-pointer',
                    modoVis === 'mes' ? 'bg-[#1A3EB5] text-white' : 'bg-white text-slate-500 hover:bg-slate-50'
                  )}
                >Mensal</button>
              </div>
            </div>
          }
        />
        <div ref={sentinelRef} className="h-px" />

        {/*
          Ghost + absolute: o wrapper sticky reserva sempre a altura do card completo
          (ghost invisível), evitando layout shift e o bounce.
          O card compacto é sobreposto via absolute sem afetar o fluxo.
        */}
        <div className={clsx('relative', cardsSticky && 'sticky top-0 z-40')}>
          {/* Ghost: reserva a altura total para evitar layout shift */}
          <div className={cardsSticky ? 'invisible pointer-events-none' : undefined}>
            <MetricCards metricas={metricas} modoVis={modoVis} />
          </div>

          {/* Card compacto: fundo e sombra próprios, cobre exatamente sua altura */}
          {cardsSticky && (
            <div
              className="absolute top-0 inset-x-0 bg-white pt-2.5 pb-3"
              style={{ boxShadow: '0 4px 12px -4px rgba(0,0,0,0.10)' }}
            >
              {/* Toggle fica visível mesmo no modo congelado */}
              <div className="flex justify-start mb-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-[0.5px]">Visão</span>
                  <div className="inline-flex rounded-lg overflow-hidden border border-slate-200 text-[11px] font-semibold">
                    <button
                      onClick={() => setModoVis('acum')}
                      className={clsx(
                        'px-3 py-1.5 transition-colors cursor-pointer',
                        modoVis === 'acum' ? 'bg-[#1A3EB5] text-white' : 'bg-white text-slate-500 hover:bg-slate-50'
                      )}
                    >Acumulada</button>
                    <button
                      onClick={() => setModoVis('mes')}
                      className={clsx(
                        'px-3 py-1.5 border-l border-slate-200 transition-colors cursor-pointer',
                        modoVis === 'mes' ? 'bg-[#1A3EB5] text-white' : 'bg-white text-slate-500 hover:bg-slate-50'
                      )}
                    >Mensal</button>
                  </div>
                </div>
              </div>
              <MetricCards metricas={metricas} compact modoVis={modoVis} />
            </div>
          )}
        </div>

        {analise && (
          <div className={clsx(
            'mt-4 rounded-xl border shadow-sm overflow-hidden',
            analise.fonte === 'erro' ? 'border-red-200' : 'border-[#B8CCF1]'
          )}>
            {/* ── Cabeçalho + texto executivo ── */}
            <div className={clsx(
              'px-5 pt-4',
              analiseMinimized ? 'pb-4' : 'pb-4',
              analise.fonte === 'erro' ? 'bg-red-50' : 'bg-gradient-to-r from-[#EFF6FF] to-white'
            )}>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-base select-none">
                  {analise.fonte === 'claude' ? '🤖' : analise.fonte === 'erro' ? '⚠️' : '✦'}
                </span>
                <span className="text-[9px] font-bold uppercase tracking-[0.6px] text-slate-400">
                  {analise.fonte === 'claude' ? 'Análise IA · Claude' : analise.fonte === 'erro' ? 'Erro' : 'Diagnóstico automático'}
                </span>
                <button
                  onClick={() => setAnaliseMinimized(v => !v)}
                  className="ml-auto flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-semibold text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  title={analiseMinimized ? 'Expandir' : 'Minimizar'}
                >
                  {analiseMinimized ? 'Expandir' : 'Minimizar'}
                  <svg width="10" height="10" viewBox="0 0 14 14" fill="none">
                    {analiseMinimized
                      ? <path d="M2 4.5L7 9.5L12 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                      : <path d="M2 9.5L7 4.5L12 9.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                    }
                  </svg>
                </button>
              </div>
              {!analiseMinimized && (
                <p className="text-[13px] text-slate-700 leading-relaxed m-0">{analise.texto}</p>
              )}
            </div>

            {/* ── Dois blocos: positivos | negativos — compactos, sem esticar ── */}
            {!analiseMinimized && analise.fonte !== 'erro' && (
              <div className="flex items-start gap-8 px-5 py-4 bg-white border-t border-slate-200">

                {/* Bloco T1 — situação favorável */}
                <div className="shrink-0">
                  <p className="text-[9px] font-bold uppercase tracking-[0.6px] text-emerald-600 m-0 mb-2">
                    ✓ Situação favorável · T1
                  </p>
                  {(analise.positivos || []).length === 0 ? (
                    <p className="text-[11px] text-slate-400 m-0">Nenhum empreendimento em T1</p>
                  ) : (
                    <table className="border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100">
                          <th className="text-left text-[9px] font-bold text-slate-400 uppercase tracking-[0.4px] pb-1 pr-4">Empreendimento</th>
                          <th className="text-right text-[9px] font-bold text-slate-400 uppercase tracking-[0.4px] pb-1">Inadimp. Acum.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(analise.positivos || []).slice(0, 7).map((e) => (
                          <tr key={e.nome}>
                            <td className="text-[11px] text-slate-600 pr-4 py-[3px] whitespace-nowrap">{e.nome}</td>
                            <td className="text-[11px] font-semibold text-emerald-600 tabular-nums text-right py-[3px]">
                              {e.atual != null ? e.atual.toFixed(1) + '%' : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {(analise.positivos || []).length > 7 && (
                    <p className="text-[10px] text-slate-400 mt-1.5 m-0">+ {analise.positivos.length - 7} outros</p>
                  )}
                </div>

                {/* Separador vertical */}
                <div className="w-px self-stretch bg-slate-200 shrink-0" />

                {/* Bloco T2/T3 — requer atenção */}
                <div className="shrink-0">
                  <p className="text-[9px] font-bold uppercase tracking-[0.6px] text-red-500 m-0 mb-2">
                    ⚠ Requer atenção · T2 / T3
                  </p>
                  {(analise.negativos || []).length === 0 ? (
                    <p className="text-[11px] text-slate-400 m-0">Nenhum empreendimento em T2 ou T3</p>
                  ) : (
                    <table className="border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100">
                          <th className="text-left text-[9px] font-bold text-slate-400 uppercase tracking-[0.4px] pb-1 pr-4">Empreendimento</th>
                          <th className="text-right text-[9px] font-bold text-slate-400 uppercase tracking-[0.4px] pb-1 pr-3">Inadimp. Acum.</th>
                          <th className="text-center text-[9px] font-bold text-slate-400 uppercase tracking-[0.4px] pb-1">Tier</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(analise.negativos || []).slice(0, 7).map((e) => (
                          <tr key={e.nome}>
                            <td className="text-[11px] text-slate-600 pr-4 py-[3px] whitespace-nowrap">{e.nome}</td>
                            <td className={clsx(
                              'text-[11px] font-semibold tabular-nums text-right pr-3 py-[3px]',
                              e.tier === 'T3' ? 'text-red-600' : 'text-amber-600'
                            )}>
                              {e.atual != null ? e.atual.toFixed(1) + '%' : '—'}
                            </td>
                            <td className={clsx(
                              'text-[9px] font-bold text-center py-[3px] whitespace-nowrap',
                              e.tier === 'T3' ? 'text-red-500' : 'text-amber-500'
                            )}>
                              {e.tier}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {(analise.negativos || []).length > 7 && (
                    <p className="text-[10px] text-slate-400 mt-1.5 m-0">+ {analise.negativos.length - 7} outros</p>
                  )}
                </div>

              </div>
            )}

            {/* ── Rodapé: botão minimizar/expandir ── */}
            <button
              onClick={() => setAnaliseMinimized(v => !v)}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 border-t border-slate-200 bg-white hover:bg-slate-50 cursor-pointer transition-colors text-slate-400 hover:text-slate-600"
              title={analiseMinimized ? 'Expandir' : 'Minimizar'}
            >
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
                {analiseMinimized
                  ? <path d="M2 4.5L7 9.5L12 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                  : <path d="M2 9.5L7 4.5L12 9.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                }
              </svg>
            </button>
          </div>
        )}

        <SectionLabel label="Diagnóstico de Inadimplência (tb_ranking_inadimplencia)" />
        <div className="grid gap-4" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)' }}>

          {/* ── Coluna esquerda: tipologia + tier empilhados ─────────────── */}
          <div className="flex flex-col gap-4">

            <div className="bg-gradient-to-b from-white to-[#F6FAFF] border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <p className="text-slate-500 text-[11px] font-bold uppercase tracking-[0.6px] m-0">Inadimplência atual por tipologia</p>
                <span className="text-[10px] text-slate-400">Clique para filtrar · Ctrl para múltiplos</span>
              </div>
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={tipologiaChartData} margin={{ top: 10, right: 10, left: 8, bottom: 4 }}>
                    <CartesianGrid stroke={BRAND.grid} strokeDasharray="2 4" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: BRAND.text, fontSize: 11, fontWeight: 700 }} axisLine={false} tickLine={false} />
                    <YAxis hide />
                    <Tooltip formatter={(v) => [formatarPercentual(v), 'Inadimplência atual']} contentStyle={{ borderRadius: 10, borderColor: '#B8CCF1' }} />
                    <Bar dataKey="percentual" radius={[7, 7, 0, 0]} isAnimationActive={false} onClick={handleTipologiaClick} cursor="pointer" shape={<TipologiaBarShape />}>
                      <LabelList dataKey="percentual" position="top" fill={BRAND.text} fontSize={11} fontWeight={700} formatter={(v) => formatarPercentual(v)} />
                      <LabelList dataKey="valor" content={(p) => <PillLabel {...p} />} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-gradient-to-b from-white to-[#F6FAFF] border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <p className="text-slate-500 text-[11px] font-bold uppercase tracking-[0.6px] m-0">Inadimplência acumulada por tier</p>
                <span className="text-[10px] text-slate-400">Clique para filtrar · Ctrl para múltiplos</span>
              </div>
              <div className="h-[170px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={tierChartData} margin={{ top: 10, right: 10, left: 8, bottom: 4 }}>
                    <CartesianGrid stroke={BRAND.grid} strokeDasharray="2 4" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: BRAND.text, fontSize: 11, fontWeight: 700 }} axisLine={false} tickLine={false} />
                    <YAxis hide />
                    <Tooltip formatter={(v) => [formatarPercentual(v), 'Inadimplência acumulada']} contentStyle={{ borderRadius: 10, borderColor: '#B8CCF1' }} />
                    <Bar dataKey="percentual" radius={[7, 7, 0, 0]} isAnimationActive={false} onClick={handleTierClick} cursor="pointer">
                      {tierChartData.map((entry) => (
                        <Cell key={entry.tier} fill={entry.cor} fillOpacity={entry.ativo ? 0.9 : 0.3} />
                      ))}
                      <LabelList dataKey="percentual" position="top" fill={BRAND.text} fontSize={11} fontWeight={700} formatter={(v) => formatarPercentual(v)} />
                      <LabelList dataKey="valor" content={(p) => <PillLabel {...p} />} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>

          {/* ── Coluna direita: gestores ─────────────────────────────────── */}
          <div className="bg-gradient-to-b from-white to-[#F6FAFF] border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <p className="text-slate-500 text-[11px] font-bold uppercase tracking-[0.6px] m-0">Gestores por inadimplência atual</p>
              <span className="text-[10px] text-slate-400">Clique para filtrar tabela · Ctrl para múltiplos</span>
            </div>
            <div className="flex-1 min-h-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={gestorChartData} layout="vertical" margin={{ top: 10, right: 36, left: 8, bottom: 4 }}>
                  <CartesianGrid stroke={BRAND.grid} strokeDasharray="2 4" horizontal={false} />
                  <XAxis hide type="number" />
                  <YAxis type="category" dataKey="gestor" width={170} tick={{ fill: BRAND.text, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v) => [formatarPercentual(v), 'Inadimplência atual']} contentStyle={{ borderRadius: 10, borderColor: '#B8CCF1' }} />
                  <Bar dataKey="percentual" radius={[0, 7, 7, 0]} isAnimationActive={false} onClick={handleGestorClick} cursor="pointer" shape={<GestorBarShape />}>
                    <LabelList dataKey="percentual" position="right" fill={BRAND.text} fontSize={11} fontWeight={700} formatter={(v) => formatarPercentual(v)} />
                    <LabelList dataKey="valor" content={(p) => <PillLabel {...p} horizontal />} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>

        <TierExplanation />

        <div className="mt-3 bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <p className="text-slate-500 text-[11px] font-bold uppercase tracking-[0.6px] m-0">Empreendimentos no filtro atual (tb_ranking_inadimplencia)</p>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-400">{empreendimentosRows.length} itens</span>
              {filtros.empreendimentos.length > 0 && (
                <>
                  <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded text-[10px] font-semibold">
                    {filtros.empreendimentos.length} marcado{filtros.empreendimentos.length > 1 ? 's' : ''}
                  </span>
                  <button
                    onClick={() => handlers.toggleEmpreendimento(null, false)}
                    className="px-2 py-0.5 rounded text-[10px] font-semibold border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer transition-colors"
                    title="Limpar seleção (Esc)"
                  >
                    Limpar
                  </button>
                </>
              )}
            </div>
          </div>
          <div className="max-h-[260px] overflow-auto border border-slate-200 rounded-lg">
            <table className="w-full border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-2 py-2 w-7 bg-slate-50" />
                  <th className="group text-left px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px] cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('nome')}>
                    <div className="flex items-center">Empreendimento<ColInfo tip={"Nome do empreendimento.\nColuna BD: nome_empreendimento"} /><SortIndicator currentSort={sortConfig} columnKey="nome" /></div>
                  </th>
                  <th className="group text-left px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px] cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('tipologia')}>
                    <div className="flex items-center">Tipologia<ColInfo tip={"Vertical do produto (Incorporação, Urbanismo).\nColuna BD: vertical"} /><SortIndicator currentSort={sortConfig} columnKey="tipologia" /></div>
                  </th>
                  <th className="group text-left px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px] cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('gestor')}>
                    <div className="flex items-center">Gestor<ColInfo tip={"Gestor responsável pelo empreendimento.\nColuna BD: gestor"} /><SortIndicator currentSort={sortConfig} columnKey="gestor" /></div>
                  </th>
                  <th className="group text-right px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px] cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('mediaU12m')}>
                    <div className="flex items-center justify-end">Inadimp. U12M {modoVis === 'acum' ? 'Acum.' : 'Mensal'}<ColInfo tip={"Média ponderada dos últimos 12 meses.\nColuna BD: media_u12m_acumulada_pct_pond / media_u12m_mensal_pct_pond"} /><SortIndicator currentSort={sortConfig} columnKey="mediaU12m" /></div>
                  </th>
                  <th className="group text-right px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px] cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('atual')}>
                    <div className="flex items-center justify-end">Inadimp. {modoVis === 'acum' ? 'Acumulada' : 'Mensal'}<ColInfo tip={"Percentual de inadimplência no fechamento.\nColuna BD: inadimplencia_acumulada_pct / inadimplencia_mes_pct"} /><SortIndicator currentSort={sortConfig} columnKey="atual" /></div>
                  </th>
                  <th className="group text-right px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px] cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('valor')}>
                    <div className="flex items-center justify-end">Valor Inadimp.<ColInfo tip={"Valor total da inadimplência em R$.\nColuna BD: inadimplencia_acumulada_valor / inadimplencia_mes_valor"} /><SortIndicator currentSort={sortConfig} columnKey="valor" /></div>
                  </th>
                  <th className="group text-right px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px] cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('tendencia')}>
                    <div className="flex items-center justify-end">Tendência<ColInfo tip={"Compara U6M vs U12M da inadimplência mensal.\nColuna BD: tendencia_mensal"} /><SortIndicator currentSort={sortConfig} columnKey="tendencia" /></div>
                  </th>
                  <th className="group text-right px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px] cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('tier')}>
                    <div className="flex items-center justify-end">Tier Empreendimento<ColInfo tip={"Acumulada (igual para ambas): ≤3% T1 · ≤5% T2 · >5% T3\nIncorporação — Mensal: ≤15% T1 · ≤20% T2 · >20% T3\nUrbanismo — Mensal: ≤20% T1 · ≤25% T2 · >25% T3\nPior dos dois critérios prevalece.\nColuna BD: tier_empreendimento"} /><SortIndicator currentSort={sortConfig} columnKey="tier" /></div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {empreendimentosRows.map((row, idx) => {
                  const marcado = filtros.empreendimentos.includes(row.nome)
                  return (
                  <tr
                    key={row.nome}
                    className={clsx(
                      'transition-colors',
                      marcado
                        ? 'bg-blue-50 border-l-2 border-blue-500'
                        : idx % 2 === 0 ? 'bg-white hover:bg-slate-50' : 'bg-slate-50/50 hover:bg-slate-100'
                    )}
                  >
                    <td className="px-2 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={marcado}
                        onChange={() => handlers.toggleEmpreendimento(row.nome, true)}
                        className="cursor-pointer accent-blue-600 w-3.5 h-3.5"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <button
                        onClick={() => handleAgingDrilldown(row.nome, row.projectId, competenciaReferenciaDash)}
                        className={clsx(
                          'flex items-center gap-1.5 text-[12px] font-semibold text-left cursor-pointer group bg-transparent border-none p-0',
                          agingDrilldownEmp === row.nome ? 'text-blue-700' : 'text-slate-700 hover:text-blue-600'
                        )}
                        title="Ver clientes inadimplentes"
                      >
                        <span>{row.nome}</span>
                        <svg
                          width="9" height="9" viewBox="0 0 9 9" fill="none"
                          className={clsx(
                            'shrink-0 transition-transform duration-200',
                            agingDrilldownEmp === row.nome ? 'rotate-90 text-blue-500' : 'text-slate-300 group-hover:text-blue-400'
                          )}
                        >
                          <path d="M2.5 1.5L6.5 4.5L2.5 7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                    </td>
                    <td className="px-3 py-2 text-[12px] text-slate-600">{row.tipologia}</td>
                    <td className="px-3 py-2 text-[12px] text-slate-600">{row.gestor}</td>
                    <td className="px-3 py-2 text-[12px] text-right text-slate-700">{formatarPercentual(row.mediaU12m)}</td>
                    <td className="px-3 py-2 text-[12px] text-right text-slate-700">{formatarPercentual(row.atual)}</td>
                    <td className="px-3 py-2 text-[12px] text-right text-slate-700">{formatarMoeda(row.valor)}</td>
                    <td className="px-3 py-2 text-[12px] text-right text-slate-700">{row.tendencia}</td>
                    <td className="px-3 py-2 text-right"><TierBadge tier={row.tier} /></td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Drill-down: Aging Detalhado ──────────────────────────────────── */}
        {agingDrilldownEmp && (
          <div
            ref={agingPanelRef}
            className="mt-3 bg-white border border-blue-200 rounded-xl shadow-sm overflow-hidden"
            style={{ animation: 'agingFadeIn 0.15s ease-out' }}
          >
            <style>{`@keyframes agingFadeIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}`}</style>

            {/* Cabeçalho do painel */}
            <div className="px-4 py-3 bg-gradient-to-r from-blue-50 to-white border-b border-blue-100 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.6px] m-0">
                  Aging Detalhado · Clientes Inadimplentes
                </p>
                <p className="text-[13px] font-bold text-slate-800 mt-0.5 truncate">{agingDrilldownEmp}</p>
                <p className="text-[10px] text-slate-400 mt-0.5 font-mono">
                  project_id: <span className={agingDrilldownProjectId ? 'text-blue-600' : 'text-red-400 font-bold'}>{String(agingDrilldownProjectId ?? 'null — não encontrado!')}</span>
                </p>
                {agingDrilldownComp && (
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Competência referência: <span className="text-slate-600 font-semibold">{formatarData(agingDrilldownComp)}</span>
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {!agingDrilldownLoading && agingDrilldownData.length > 0 && (
                  <span className="text-[10px] text-slate-400">{agingDrilldownData.length} cliente{agingDrilldownData.length !== 1 ? 's' : ''}</span>
                )}
                <span className="text-[10px] text-slate-300">ESC para fechar</span>
                <button
                  onClick={() => {
                    setAgingDrilldownEmp(null)
                    setAgingDrilldownProjectId(null)
                    setAgingDrilldownComp(null)
                    setAgingDrilldownData([])
                  }}
                  className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-blue-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer border-none bg-transparent"
                  title="Fechar (ESC)"
                >
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                    <path d="M1.5 1.5L8.5 8.5M8.5 1.5L1.5 8.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Conteúdo */}
            {agingDrilldownLoading ? (
              <div className="p-8 text-center">
                <div className="inline-block w-5 h-5 border-2 border-blue-200 border-t-blue-500 rounded-full animate-spin" />
                <p className="text-[11px] text-slate-400 mt-2">Carregando clientes...</p>
              </div>
            ) : agingDrilldownError ? (
              <div className="p-6 text-center">
                <p className="text-[12px] text-red-400">{agingDrilldownError}</p>
              </div>
            ) : agingDrilldownData.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-[12px] text-slate-400">Nenhum cliente encontrado para este empreendimento.</p>
              </div>
            ) : (
              <AgingDetalhadoTable data={agingDrilldownData} />
            )}
          </div>
        )}

        <div className="mt-5 bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          {/* ── Cabeçalho ── */}
          <div className="flex items-start justify-between mb-1 gap-4">
            <div className="min-w-0">
              <p className="text-slate-500 text-[11px] font-bold uppercase tracking-[0.6px] m-0">
                Evolução da inadimplência {modoVis === 'acum' ? 'acumulada' : 'mensal'}
              </p>
              {/* Legenda visual */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5">
                <span className="flex items-center gap-1.5 text-[10px] text-slate-700 font-medium">
                  <svg width="20" height="8" viewBox="0 0 20 8" style={{ display: 'block' }}>
                    <line x1="0" y1="4" x2="20" y2="4" stroke="#002055" strokeWidth="2.2" />
                  </svg>
                  % Inadimp. atual
                </span>
                <span className="flex items-center gap-1.5 text-[10px] text-slate-500">
                  <svg width="20" height="8" viewBox="0 0 20 8" style={{ display: 'block' }}>
                    <line x1="0" y1="4" x2="20" y2="4" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="3 3" />
                  </svg>
                  % Ano anterior
                </span>
                <span className="flex items-center gap-1.5 text-[10px] text-[#6366f1] font-medium">
                  <svg width="20" height="8" viewBox="0 0 20 8" style={{ display: 'block' }}>
                    <line x1="0" y1="4" x2="20" y2="4" stroke="#6366f1" strokeWidth="1.8" strokeDasharray="5 3" />
                  </svg>
                  Projeção 6m
                </span>
                <span className="flex items-center gap-1.5 text-[10px] text-slate-500">
                  <span className="inline-block w-2.5 h-3 rounded-[2px]" style={{ background: '#1A6EE8', opacity: 0.85 }} />
                  R$ atual
                </span>
                <span className="flex items-center gap-1.5 text-[10px] text-slate-400">
                  <span className="inline-block w-2.5 h-3 rounded-[2px] bg-slate-300" />
                  R$ ano ant.
                </span>
              </div>
            </div>
            {/* Toggle mensal / trimestral */}
            <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden shrink-0 mt-0.5">
              {['mensal', 'trimestral'].map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriodoEvolucao(p)}
                  className={clsx(
                    'px-3 py-1 text-[10px] font-semibold transition-colors cursor-pointer border-none',
                    periodoEvolucao === p
                      ? 'bg-[#1A3EB5] text-white'
                      : 'bg-white text-slate-500 hover:bg-slate-50'
                  )}
                >
                  {p === 'mensal' ? 'Mensal' : 'Trimestral'}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[300px] mt-3">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={evolucaoChartData} margin={{ top: 10, right: 52, left: 8, bottom: 8 }}>
                <CartesianGrid stroke={BRAND.grid} strokeDasharray="2 4" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: BRAND.text, fontSize: 10 }}
                  axisLine={false} tickLine={false}
                  interval="preserveStartEnd"
                />
                {/* Eixo Y esquerdo: valor R$ (oculto, escala das barras) */}
                <YAxis yAxisId="valor" hide />
                {/* Eixo Y direito: % */}
                <YAxis
                  yAxisId="pct"
                  orientation="right"
                  tick={{ fill: BRAND.text, fontSize: 10 }}
                  axisLine={false} tickLine={false}
                  tickFormatter={(v) => `${v.toFixed(1)}%`}
                  width={44}
                />
                <Tooltip
                  formatter={(value, name) => {
                    if (name === 'valorYoY')      return [formatarMoeda(value),    'Em aberto (ano ant.)']
                    if (name === 'valor')          return [formatarMoeda(value),    'Em aberto']
                    if (name === 'pctYoY')         return [formatarPercentual(value), '% acum. (ano ant.)']
                    if (name === 'pctHistorico')   return [formatarPercentual(value), '% acum. atual']
                    if (name === 'pctProjetado')   return [formatarPercentual(value), '% acum. (projeção)']
                    return [value, name]
                  }}
                  contentStyle={{ borderRadius: 10, borderColor: '#B8CCF1', fontSize: 11 }}
                />

                {/* Linha de referência separando histórico de projeção */}
                {primeiroProjetado && (
                  <ReferenceLine
                    yAxisId="pct"
                    x={primeiroProjetado}
                    stroke="#6366f1"
                    strokeDasharray="3 3"
                    strokeWidth={1}
                    label={{ value: 'Projeção', position: 'insideTopLeft', fontSize: 9, fill: '#6366f1' }}
                  />
                )}

                {/* Barras YoY (cinza claro, atrás) */}
                <Bar yAxisId="valor" dataKey="valorYoY" name="valorYoY" fill="#CBD5E1" radius={[3, 3, 0, 0]} maxBarSize={16} />
                {/* Barras atual (azul, na frente) */}
                <Bar yAxisId="valor" dataKey="valor" name="valor" radius={[3, 3, 0, 0]} maxBarSize={16}>
                  {evolucaoChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.projetado ? 'transparent' : BRAND.blueOcean} fillOpacity={0.85} />
                  ))}
                </Bar>

                {/* Linha % ano anterior (cinza tracejado) */}
                <Line
                  yAxisId="pct" type="monotone" dataKey="pctYoY" name="pctYoY"
                  stroke="#94A3B8" strokeWidth={1.2} strokeDasharray="3 3"
                  dot={false} activeDot={false} connectNulls
                />
                {/* Linha % histórica (azul sólido) */}
                <Line
                  yAxisId="pct" type="monotone" dataKey="pctHistorico" name="pctHistorico"
                  stroke={BRAND.blueDeep} strokeWidth={2}
                  dot={false} activeDot={{ r: 3 }} connectNulls
                />
                {/* Linha % projetada (roxo tracejado) */}
                <Line
                  yAxisId="pct" type="monotone" dataKey="pctProjetado" name="pctProjetado"
                  stroke="#6366f1" strokeWidth={1.8} strokeDasharray="5 3"
                  dot={false} activeDot={{ r: 3 }} connectNulls
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  )
}
