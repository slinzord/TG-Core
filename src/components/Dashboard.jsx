import { useEffect, useMemo, useState, useRef } from 'react'
import { clsx } from 'clsx'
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

// Tier por thresholds absolutos — dois critérios independentes, pior prevalece.
// [t1_max, t2_max]: valor <= t1_max → T1 | <= t2_max → T2 | > t2_max → T3
const TIER_LIMITES = {
  incorporacao: { mes: [15, 20], acum: [3, 4.5] },
  default:      { mes: [20, 25], acum: [5, 7.5] },
}
function _scoreDim(v, [t1, t2]) {
  return v <= t1 ? 'T1' : v <= t2 ? 'T2' : 'T3'
}
function calcTier(r) {
  const vert = normalizeText(tipologiaOf(r))
  const lim  = vert.includes('incorporacao') ? TIER_LIMITES.incorporacao : TIER_LIMITES.default
  const tAcum = _scoreDim(asPct(r.inadimplencia_acumulada_pct), lim.acum)
  const tMes  = _scoreDim(asPct(r.inadimplencia_mes_pct),      lim.mes)
  // pior dos dois critérios prevalece
  return tAcum > tMes ? tAcum : tMes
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

  // Tier pill no centro da barra
  const TIER_COLOR = { T1: '#10b981', T2: '#f59e0b', T3: '#ef4444' }
  const tierStr   = payload?.tier
  const tierColor = TIER_COLOR[tierStr]
  const cy        = y + height / 2
  const pillW     = 22
  const pillH     = 12
  const pillCx    = x + width / 2
  const showPill  = width > 45 && tierStr && tierColor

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
            {tierStr}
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
      incorp: 'acum. ≤ 3% e mensal ≤ 15%', demais: 'acum. ≤ 5% e mensal ≤ 20%' },
    { tier: 'T2 · Atenção', dot: 'bg-amber-400',   txt: 'text-amber-700',
      incorp: 'acum. ≤ 4,5% e mensal ≤ 20%', demais: 'acum. ≤ 7,5% e mensal ≤ 25%' },
    { tier: 'T3 · Crítico', dot: 'bg-red-400',     txt: 'text-red-600',
      incorp: 'acum. > 4,5% ou mensal > 20%', demais: 'acum. > 7,5% ou mensal > 25%' },
  ]
  return (
    <div className="mt-3 pt-2.5 border-t border-slate-100">
      <div className="grid grid-cols-[auto_1fr_1fr] gap-x-4 gap-y-1 items-center">
        <div />
        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-[0.5px]">Incorporação</span>
        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-[0.5px]">Loteamento · Condomínio</span>
        {rows.map(({ tier, dot, txt, incorp, demais }) => (
          <>
            <div key={tier} className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={`w-2 h-2 rounded-full ${dot} shrink-0`} />
              <span className={`text-[10px] font-semibold ${txt}`}>{tier}</span>
            </div>
            <span className="text-[9.5px] text-slate-500">{incorp}</span>
            <span className="text-[9.5px] text-slate-500">{demais}</span>
          </>
        ))}
      </div>
      <p className="text-[9px] text-slate-400 mt-1.5">
        Pior dos dois critérios prevalece · Tier do gestor = pior resultado entre seus empreendimentos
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

  // ESC limpa todas as seleções (tipologias + empreendimentos + gestor do gráfico)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (filtros.tipologias.length > 0) handlers.toggleTipologia(null, false)
        if (filtros.empreendimentos.length > 0) handlers.toggleEmpreendimento(null, false)
        if (localGestorSel.length > 0) {
          setLocalGestorSel([])
          handlers.toggleGestor(null, false)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [filtros.tipologias, filtros.empreendimentos, localGestorSel, handlers])

  const estruturalBase = useMemo(() => {
    return dadosEstruturais.filter((r) => {
      if (!r.competencia) return false
      if (filtros.tipologias.length && !filtros.tipologias.includes(tipologiaOf(r))) return false
      if (filtros.gestores.length && !filtros.gestores.includes(r.gestor)) return false
      if (filtros.clusters.length && !filtros.clusters.includes(r.cluster)) return false
      if (filtros.empreendimentos.length && !filtros.empreendimentos.includes(r.nome_empreendimento)) return false
      return true
    })
  }, [dadosEstruturais, filtros.tipologias, filtros.gestores, filtros.clusters, filtros.empreendimentos])

  // tipologiaRows NÃO filtra por gestor: o gráfico de tipologias sempre mostra todas as barras.
  // O realce visual é feito via gestorTipologias (dimming), não ocultando as demais.
  const tipologiaRows = useMemo(() => {
    return dadosEstruturais.filter((r) => {
      if (!r.competencia) return false
      if (filtros.clusters.length && !filtros.clusters.includes(r.cluster)) return false
      if (filtros.empreendimentos.length && !filtros.empreendimentos.includes(r.nome_empreendimento)) return false
      return true
    })
  }, [dadosEstruturais, filtros.clusters, filtros.empreendimentos])

  const gestorRows = useMemo(() => {
    return dadosEstruturais.filter((r) => {
      if (!r.competencia) return false
      if (filtros.tipologias.length && !filtros.tipologias.includes(tipologiaOf(r))) return false
      if (filtros.clusters.length && !filtros.clusters.includes(r.cluster)) return false
      if (filtros.empreendimentos.length && !filtros.empreendimentos.includes(r.nome_empreendimento)) return false
      return true
    })
  }, [dadosEstruturais, filtros.tipologias, filtros.clusters, filtros.empreendimentos])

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
      inadAcum += r.inadimplencia_acumulada_valor ?? 0
      venc     += r.vencimento_acumulado_base     ?? 0
    })
    return venc > 0 ? (inadAcum / venc) * 100 : null
  }

  // mediaTipologia: % ponderada histórica = SUM/SUM por competencia, depois média dos meses
  const mediaTipologia = useMemo(() => {
    const GRUPOS = ['Todos', 'Incorporação', 'Condomínio', 'Loteamento']
    const byCompGrupo = {}
    tipologiaRows.forEach((r) => {
      const c = r.competencia
      const t = normalizeText(tipologiaOf(r))
      const grupos = ['Todos']
      if (t.includes('incorporacao')) grupos.push('Incorporação')
      if (t.includes('condominio'))   grupos.push('Condomínio')
      if (t.includes('loteamento'))   grupos.push('Loteamento')
      grupos.forEach((g) => {
        const k = `${g}||${c}`
        if (!byCompGrupo[k]) byCompGrupo[k] = { inadAcum: 0, venc: 0 }
        byCompGrupo[k].inadAcum += r.inadimplencia_acumulada_valor ?? 0
        byCompGrupo[k].venc     += r.vencimento_acumulado_base     ?? 0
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
  }, [tipologiaRows])

  // tipologiaChartData: % ponderada do último competencia (SUM/SUM por tipologia)
  const tipologiaChartData = useMemo(() => {
    const seed = {
      Todos:        { label: 'Todos',        rows: [], cor: BRAND.blueDeep },
      'Incorporação': { label: 'Incorporação', rows: [], cor: BRAND.blueRoyal },
      Condomínio:   { label: 'Condomínio',   rows: [], cor: BRAND.blueOcean },
      Loteamento:   { label: 'Loteamento',   rows: [], cor: BRAND.aqua },
    }
    snapshotTipologiaBase.forEach((r) => {
      const t = normalizeText(tipologiaOf(r))
      seed.Todos.rows.push(r)
      if (t.includes('incorporacao')) seed['Incorporação'].rows.push(r)
      if (t.includes('condominio'))   seed.Condomínio.rows.push(r)
      if (t.includes('loteamento'))   seed.Loteamento.rows.push(r)
    })
    return Object.values(seed).map((s) => ({
      label:      s.label,
      cor:        s.cor,
      percentual: pctPondGrupo(s.rows),
      valor:      s.rows.reduce((sum, r) => sum + (r.inadimplencia_acumulada_valor ?? 0), 0),
      media:      mediaTipologia[s.label] || 0,
      ativo: gestorTipologias
        ? gestorTipologias.has(s.label)
        : s.label === 'Todos' ? filtros.tipologias.length === 0 : filtros.tipologias.includes(s.label),
    }))
  }, [snapshotTipologiaBase, mediaTipologia, filtros.tipologias, gestorTipologias])

  // gestorChartData: % ponderada do último comp (SUM/SUM) + média histórica SUM/SUM por gestor
  const gestorChartData = useMemo(() => {
    // Snapshot: SUM/SUM por gestor
    const accGest = {}
    snapshotGestorBase.forEach((r) => {
      const g = r.gestor || 'Sem gestor'
      if (!accGest[g]) accGest[g] = { inadAcum: 0, venc: 0 }
      accGest[g].inadAcum += r.inadimplencia_acumulada_valor ?? 0
      accGest[g].venc     += r.vencimento_acumulado_base     ?? 0
    })
    // Tier distribution: contagem de empreendimentos por tier no último competencia
  const tierByGest = {}
  snapshotGestorBase.forEach((r) => {
    const g = r.gestor || 'Sem gestor'
    if (!tierByGest[g]) tierByGest[g] = { t1: 0, t2: 0, t3: 0 }
    const t = calcTier(r)
    if (t === 'T1') tierByGest[g].t1++
    else if (t === 'T2') tierByGest[g].t2++
    else tierByGest[g].t3++
  })

  // Histórico: SUM/SUM por (gestor, competencia) → avg dos meses
    const histByGestComp = {}
    gestorRows.forEach((r) => {
      const g = r.gestor || 'Sem gestor'
      const c = r.competencia
      const k = `${g}||${c}`
      if (!histByGestComp[k]) histByGestComp[k] = { g, inadAcum: 0, venc: 0 }
      histByGestComp[k].inadAcum += r.inadimplencia_acumulada_valor ?? 0
      histByGestComp[k].venc     += r.vencimento_acumulado_base     ?? 0
    })
    const histMedia = {}
    Object.values(histByGestComp).forEach(({ g, inadAcum, venc }) => {
      if (!histMedia[g]) histMedia[g] = []
      if (venc > 0) histMedia[g].push((inadAcum / venc) * 100)
    })

    return Object.entries(accGest)
      .map(([gestor, d]) => {
        const gT = tierByGest[gestor] || { t1: 0, t2: 0, t3: 0 }
        return {
          gestor,
          percentual: d.venc > 0 ? (d.inadAcum / d.venc) * 100 : null,
          valor:      d.inadAcum,
          media:      media(histMedia[gestor] || []),
          ativo:      localGestorSel.includes(gestor),
          tier:       gT.t3 > 0 ? 'T3' : gT.t2 > 0 ? 'T2' : gT.t1 > 0 ? 'T1' : null,
        }
      })
      .sort((a, b) => (b.percentual ?? 0) - (a.percentual ?? 0))
      .slice(0, 10)
      .map((r, i) => ({ ...r, corEscala: GESTOR_SCALE[Math.min(i, GESTOR_SCALE.length - 1)] }))
  }, [snapshotGestorBase, gestorRows, localGestorSel])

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
        tipologia: tipologiaOf(ult),
        gestor: ult?.gestor || '-',
        mediaU12m: media(u12.map((r) => asPct(r.media_u12m_acumulada_pct_pond ?? r.inadimplencia_acumulada_pct))),
        atual: asPct(ult?.inadimplencia_acumulada_pct ?? ult?.inadimplencia_mes_pct),
        valor: ult?.inadimplencia_acumulada_valor ?? 0,
        tendencia: ult?.tendencia_mensal || '-',
        ranking: ult?.ranking_vertical_acumulada ?? null,
        tier: calcTier(ult),
      }
    })
    return rows.sort((a, b) => {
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
  }, [empreendimentosTableBase, sortConfig])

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

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc',
    }))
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
              <span className="text-[10px] text-slate-400">Clique para filtrar · Ctrl para múltiplos</span>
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
                    <LabelList dataKey="valor" position="insideBottom" fill="#ffffff" fontSize={10} fontWeight={700} formatter={(v) => fmtAbrev(v)} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-gradient-to-b from-white to-[#F6FAFF] border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <p className="text-slate-500 text-[11px] font-bold uppercase tracking-[0.6px] m-0">Gestores por inadimplência atual</p>
              <span className="text-[10px] text-slate-400">Clique para filtrar tabela · Ctrl para múltiplos</span>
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
                    <LabelList dataKey="valor" position="insideRight" fill="#ffffff" fontSize={10} fontWeight={700} formatter={(v) => fmtAbrev(v)} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <TierExplanation />
          </div>
        </div>

        <div className="mt-5 bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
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
                    <div className="flex items-center">Tipologia<ColInfo tip={"Vertical do produto (Incorporação, Condomínio, Loteamento).\nColuna BD: vertical"} /><SortIndicator currentSort={sortConfig} columnKey="tipologia" /></div>
                  </th>
                  <th className="group text-left px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px] cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('gestor')}>
                    <div className="flex items-center">Gestor<ColInfo tip={"Gestor responsável pelo empreendimento.\nColuna BD: gestor"} /><SortIndicator currentSort={sortConfig} columnKey="gestor" /></div>
                  </th>
                  <th className="group text-right px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px] cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('mediaU12m')}>
                    <div className="flex items-center justify-end">Inadimp. U12M Acum.<ColInfo tip={"Média ponderada dos últimos 12 meses da inadimplência acumulada.\nColuna BD: media_u12m_acumulada_pct_pond"} /><SortIndicator currentSort={sortConfig} columnKey="mediaU12m" /></div>
                  </th>
                  <th className="group text-right px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px] cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('atual')}>
                    <div className="flex items-center justify-end">Inadimp. Acumulada<ColInfo tip={"Total vencido acumulado ÷ base acumulada total no fechamento.\nColuna BD: inadimplencia_acumulada_pct"} /><SortIndicator currentSort={sortConfig} columnKey="atual" /></div>
                  </th>
                  <th className="group text-right px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px] cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('valor')}>
                    <div className="flex items-center justify-end">Valor Inadimp.<ColInfo tip={"Valor total da inadimplência acumulada em R$.\nColuna BD: inadimplencia_acumulada_valor"} /><SortIndicator currentSort={sortConfig} columnKey="valor" /></div>
                  </th>
                  <th className="group text-right px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px] cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('tendencia')}>
                    <div className="flex items-center justify-end">Tendência<ColInfo tip={"Compara U6M vs U12M da inadimplência mensal.\nColuna BD: tendencia_mensal"} /><SortIndicator currentSort={sortConfig} columnKey="tendencia" /></div>
                  </th>
                  <th className="group text-right px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px] cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('ranking')}>
                    <div className="flex items-center justify-end">Ranking<ColInfo tip={"Posição entre empreendimentos da mesma vertical.\nColuna BD: ranking_vertical_acumulada"} /><SortIndicator currentSort={sortConfig} columnKey="ranking" /></div>
                  </th>
                  <th className="group text-right px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.5px] cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('tier')}>
                    <div className="flex items-center justify-end">Tier<ColInfo tip={"Incorporação — Mensal: ≤15% T1 · ≤20% T2 · >20% T3 | Acum.: ≤3% T1 · ≤4,5% T2 · >4,5% T3\nLot./Cond. — Mensal: ≤20% T1 · ≤25% T2 · >25% T3 | Acum.: ≤5% T1 · ≤7,5% T2 · >7,5% T3\nPior dos dois critérios prevalece."} /><SortIndicator currentSort={sortConfig} columnKey="tier" /></div>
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
                    <td className="px-3 py-2 text-[12px] font-semibold text-slate-700">{row.nome}</td>
                    <td className="px-3 py-2 text-[12px] text-slate-600">{row.tipologia}</td>
                    <td className="px-3 py-2 text-[12px] text-slate-600">{row.gestor}</td>
                    <td className="px-3 py-2 text-[12px] text-right text-slate-700">{formatarPercentual(row.mediaU12m)}</td>
                    <td className="px-3 py-2 text-[12px] text-right text-slate-700">{formatarPercentual(row.atual)}</td>
                    <td className="px-3 py-2 text-[12px] text-right text-slate-700">{formatarMoeda(row.valor)}</td>
                    <td className="px-3 py-2 text-[12px] text-right text-slate-700">{row.tendencia}</td>
                    <td className="px-3 py-2 text-[12px] text-right font-semibold text-slate-700">{row.ranking ?? '-'}</td>
                    <td className="px-3 py-2 text-right"><TierBadge tier={row.tier} /></td>
                  </tr>
                  )
                })}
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
