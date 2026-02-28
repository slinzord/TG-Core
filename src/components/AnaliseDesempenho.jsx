// src/components/AnaliseDesempenho.jsx
import { useState, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { clsx } from 'clsx'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer,
} from 'recharts'

// ── Paleta de percentual ───────────────────────────────────────────────────────
const pctCor = (v) =>
  v == null ? '#94a3b8' : v > 0.10 ? '#dc2626' : v > 0.05 ? '#d97706' : '#16a34a'

const fmtPct = (v) => (v == null || isNaN(v)) ? '—' : (v * 100).toFixed(2) + '%'
const fmtPctVal = (v) => (v == null || isNaN(v)) ? null : +(v * 100).toFixed(4)

// ── Tier / Tendência ──────────────────────────────────────────────────────────
const TIER_STYLE = {
  'TIER 1 - Performance Superior': { bg: '#dcfce7', color: '#166534', border: '#bbf7d0' },
  'TIER 2 - Dentro do Padrão':     { bg: '#fef9c3', color: '#854d0e', border: '#fde68a' },
  'TIER 3 - Performance Crítica':  { bg: '#fee2e2', color: '#991b1b', border: '#fecaca' },
}
const TEND_STYLE = {
  'MELHORA': { icon: '↓', color: '#16a34a' },
  'PIORA':   { icon: '↑', color: '#dc2626' },
  'ESTÁVEL': { icon: '→', color: '#d97706' },
}
const LINHA_CORES = [
  '#1A6EE8','#e11d48','#059669','#d97706','#7c3aed',
  '#0891b2','#be185d','#15803d','#b45309','#6d28d9','#0e7490','#9d174d',
]

// ── InfoBubble ────────────────────────────────────────────────────────────────
function InfoBubble({ text }) {
  const [rect, setRect] = useState(null)
  const ref = useRef(null)
  return (
    <span ref={ref} className="inline-flex items-center ml-1 align-middle">
      <span
        onMouseEnter={() => ref.current && setRect(ref.current.getBoundingClientRect())}
        onMouseLeave={() => setRect(null)}
        className="inline-flex items-center justify-center w-[13px] h-[13px] rounded-full cursor-help shrink-0"
        style={{
          background: 'rgba(30,58,95,0.12)', border: '1.5px solid rgba(30,58,95,0.3)',
          color: '#1e3a5f', fontSize: '8px', fontWeight: '900',
        }}
      >i</span>
      {rect && createPortal(
        <div style={{
          position: 'fixed', left: rect.left + rect.width / 2, top: rect.top - 10,
          transform: 'translate(-50%, -100%)',
          background: '#001840', color: '#e2e8f0',
          padding: '12px 15px', borderRadius: '8px',
          fontSize: '11.5px', lineHeight: 1.65, width: '290px',
          zIndex: 99999, boxShadow: '0 10px 30px rgba(0,0,0,0.55)',
          whiteSpace: 'pre-line', pointerEvents: 'none',
        }}>{text}</div>,
        document.body
      )}
    </span>
  )
}

// ── CustomTooltip recharts ────────────────────────────────────────────────────
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-[#001840] border border-white/15 rounded-lg px-3.5 py-2.5 text-xs text-slate-200">
      <div className="font-bold mb-1.5 text-blue-300">{label}</div>
      {payload.map((p, i) => (
        <div key={i} className="mb-0.5" style={{ color: p.color }}>
          {p.name}: <strong>{p.value != null ? p.value.toFixed(2) + '%' : '—'}</strong>
        </div>
      ))}
    </div>
  )
}

// ── SortTh ────────────────────────────────────────────────────────────────────
function SortTh({ label, sortKey, sortState, onSort, style = {}, info }) {
  const [key, dir] = sortState
  const isActive = key === sortKey
  return (
    <th
      onClick={() => onSort(sortKey)}
      className="p-[8px_10px] text-[10px] font-bold tracking-[0.4px] uppercase cursor-pointer select-none whitespace-pre-line text-center bg-slate-100 border-b-2 border-slate-200"
      style={{ color: isActive ? '#1A6EE8' : '#475569', ...style }}
    >
      <span className="inline-flex items-center justify-center">
        {label}{isActive ? (dir === 'asc' ? ' ↑' : ' ↓') : ''}
        {info && <InfoBubble text={info} />}
      </span>
    </th>
  )
}

// ── RankDelta ─────────────────────────────────────────────────────────────────
function RankDelta({ atual, anterior }) {
  if (atual == null || anterior == null) return null
  const d = anterior - atual
  if (d === 0) return <span className="text-slate-400 text-[9px] ml-[3px]">—</span>
  return (
    <span className="text-[9px] ml-[3px] font-bold" style={{ color: d > 0 ? '#16a34a' : '#dc2626' }}>
      {d > 0 ? `↑${d}` : `↓${Math.abs(d)}`}
    </span>
  )
}

// ── Pill ──────────────────────────────────────────────────────────────────────
function Pill({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={clsx(
        'px-3 py-[3px] rounded-[10px] text-[11px] font-semibold border cursor-pointer',
        active
          ? 'border-slate-800 bg-slate-800 text-white'
          : 'border-slate-300 bg-transparent text-slate-600'
      )}
    >{label}</button>
  )
}

// ── Textos dos tooltips ────────────────────────────────────────────────────────
const INFO = {
  tier: `Classificação baseada no Z-score da U12M ponderada vs benchmark U12M da vertical no mesmo mês.

TIER 1 — Performance Superior 🟢
Z-score ≤ −1: U12M ponderada ≥ 1 desvio padrão ABAIXO da média dos peers.
Melhor desempenho relativo dentro da vertical.

TIER 2 — Dentro do Padrão 🟡
−1 < Z-score < 1: dentro do intervalo esperado da vertical.
Performance alinhada ao portfólio.

TIER 3 — Performance Crítica 🔴
Z-score ≥ 1: U12M ponderada ≥ 1 desvio padrão ACIMA da média dos peers.
Risco elevado — exige ação de gestão.

⚠ Quando há apenas 1 empreendimento na vertical em dado mês, o desvio padrão é nulo e o tier fica sem classificação.`,

  rankVertical: `Posição dentro da vertical naquele mês, ordenado pela U12M ponderada (inadimplência dos últimos 12 meses).
#1 = menor U12M ponderada = melhor desempenho recente.
A janela de 12 meses avança mês a mês — projetos com melhora recente sobem no ranking mesmo que o histórico seja longo.`,

  rankGestor: `Posição dentro do portfólio do gestor naquele mês.
Critério idêntico ao Rank Vertical: ordenado pela U12M ponderada (últimos 12 meses), ASC.
#1 = melhor empreendimento do gestor naquela competência.`,

  tierGestor: `Tier calculado pela distribuição da média histórica ponderada entre os gestores (cálculo frontend, competência selecionada).

TIER 1 — Performance Superior 🟢
Média histórica do gestor ≥ 1 desvio padrão ABAIXO da média dos gestores.

TIER 2 — Dentro do Padrão 🟡
Dentro de ±1 desvio padrão da média dos gestores.

TIER 3 — Performance Crítica 🔴
Média histórica do gestor ≥ 1 desvio padrão ACIMA da média dos gestores.`,

  mediaHist: `Média ponderada acumulada desde o início do histórico (SUM inadimplência / SUM boletado).
Referência de longo prazo — quanto mais meses de histórico, menos sensível a variações recentes.
Atenção: Tier e Ranking usam a U12M (últimos 12 meses), não a média histórica.`,

  tendencia: `Comparação entre U6M e U12M ponderados do empreendimento:
• MELHORA ↓: U6M < U12M × 0,95 (>5% abaixo)
• PIORA ↑: U6M > U12M × 1,05 (>5% acima)
• ESTÁVEL →: variação dentro de ±5%`,
}

// ── Loading Skeleton ──────────────────────────────────────────────────────────
function LoadingSkeleton() {
  return (
    <div className="py-10 text-center">
      <div className="inline-flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-[3px] border-slate-200 border-t-slate-800 rounded-full animate-spin" />
        <span className="text-slate-500 text-[13px] font-medium">
          Carregando análise estrutural…
        </span>
        <span className="text-slate-400 text-[11px]">
          A view de inadimplência pode levar alguns segundos
        </span>
      </div>
    </div>
  )
}

// ── Shared table class strings ────────────────────────────────────────────────
const TD_ROW = 'py-[7px] px-2.5 text-xs'

// ══════════════════════════════════════════════════════════════════════════════
//  ABA 1: RANKING GERAL
// ══════════════════════════════════════════════════════════════════════════════
function RankingGeral({ dados }) {
  const [sort, setSort]               = useState(['ranking_vertical_acumulada', 'asc'])
  const [filtroVertical, setFiltroVertical] = useState('todos')
  const [visao, setVisao]             = useState('empreendimento')

  const competencias = useMemo(() =>
    [...new Set(dados.map(r => r.competencia))].sort(), [dados])

  const [compIdx, setCompIdx] = useState(null)
  const idxAtual     = compIdx !== null ? compIdx : competencias.length - 1
  const compAtual    = competencias[idxAtual] ?? null
  const compAnterior = idxAtual > 0 ? competencias[idxAtual - 1] : null

  const verticais = useMemo(() => {
    const s = new Set(dados.map(r => r.vertical).filter(Boolean))
    return ['todos', ...Array.from(s).sort()]
  }, [dados])

  const snapshot = useMemo(() =>
    compAtual ? dados.filter(r => r.competencia === compAtual) : [],
    [dados, compAtual])

  const snapshotAnterior = useMemo(() => {
    if (!compAnterior) return {}
    const m = {}
    dados.filter(r => r.competencia === compAnterior).forEach(r => { m[r.nome_empreendimento] = r })
    return m
  }, [dados, compAnterior])

  const filtradoEmprend = useMemo(() =>
    filtroVertical === 'todos' ? snapshot : snapshot.filter(r => r.vertical === filtroVertical),
    [snapshot, filtroVertical])

  // ── Ranking por Gestor ─────────────────────────────────────────────────────
  const gestorRanking = useMemo(() => {
    const byG = {}
    snapshot.forEach(r => {
      if (!r.gestor) return
      if (!byG[r.gestor]) byG[r.gestor] = {
        gestor: r.gestor,
        rows: [],
        media_hist: r.media_hist_gestor_pond,
        media_u6m:  r.media_u6m_gestor_pond,
        media_u12m: r.media_u12m_gestor_pond,
      }
      byG[r.gestor].rows.push(r)
    })
    const ranked = Object.values(byG)
      .map(({ gestor, rows, media_hist, media_u6m, media_u12m }) => {
        const n = rows.length
        const avgPct = rows.reduce((s, r) => s + (r.inadimplencia_mes_pct || 0), 0) / n
        const avgVar = rows.reduce((s, r) => s + (r.var_pct_mes || 0), 0) / n
        const sumPart = rows.reduce((s, r) => s + (r.participacao_acumulada_total || 0), 0)
        const tc = {}
        rows.forEach(r => { if (r.tendencia_mensal) tc[r.tendencia_mensal] = (tc[r.tendencia_mensal] || 0) + 1 })
        const tendencia = Object.entries(tc).sort(([,a],[,b]) => b - a)[0]?.[0] ?? null
        return { gestor, nEmprend: n, pct_inadimplencia_mes: avgPct, var_pct_mes: avgVar,
          media_hist, media_u6m, media_u12m, tendencia,
          participacao_inadimplencia_total: sumPart }
      })
      .sort((a, b) => (a.media_hist ?? Infinity) - (b.media_hist ?? Infinity))
      .map((r, i) => ({ ...r, ranking: i + 1 }))

    const validos = ranked.filter(r => r.media_hist != null).map(r => r.media_hist)
    if (validos.length > 1) {
      const mean = validos.reduce((s, v) => s + v, 0) / validos.length
      const std  = Math.sqrt(validos.reduce((s, v) => s + (v - mean) ** 2, 0) / validos.length)
      return ranked.map(r => {
        if (r.media_hist == null) return { ...r, tier: null }
        if (r.media_hist < mean - std) return { ...r, tier: 'TIER 1 - Performance Superior' }
        if (r.media_hist > mean + std) return { ...r, tier: 'TIER 3 - Performance Crítica' }
        return { ...r, tier: 'TIER 2 - Dentro do Padrão' }
      })
    }
    return ranked.map(r => ({ ...r, tier: null }))
  }, [snapshot])

  const gestorAnteriorMap = useMemo(() => {
    if (!compAnterior) return {}
    const prevSnap = dados.filter(r => r.competencia === compAnterior)
    const byG = {}
    prevSnap.forEach(r => {
      if (!r.gestor) return
      if (!byG[r.gestor]) byG[r.gestor] = { gestor: r.gestor, rows: [] }
      byG[r.gestor].rows.push(r)
    })
    const m = {}
    Object.values(byG)
      .sort((a, b) => ((a.rows[0]?.media_hist_gestor_pond) ?? Infinity) - ((b.rows[0]?.media_hist_gestor_pond) ?? Infinity))
      .forEach(({ gestor }, i) => { m[gestor] = i + 1 })
    return m
  }, [dados, compAnterior])

  const ordenadoEmprend = useMemo(() => {
    const [key, dir] = sort
    return [...filtradoEmprend].sort((a, b) => {
      const va = a[key] ?? Infinity; const vb = b[key] ?? Infinity
      return dir === 'asc' ? (va > vb ? 1 : -1) : (va < vb ? 1 : -1)
    })
  }, [filtradoEmprend, sort])

  const [sortGestor, setSortGestor] = useState(['ranking', 'asc'])
  const ordenadoGestor = useMemo(() => {
    const [key, dir] = sortGestor
    return [...gestorRanking].sort((a, b) => {
      const va = a[key] ?? Infinity; const vb = b[key] ?? Infinity
      return dir === 'asc' ? (va > vb ? 1 : -1) : (va < vb ? 1 : -1)
    })
  }, [gestorRanking, sortGestor])

  const toggleSort  = (key) => setSort(([k, d]) => k === key ? [k, d === 'asc' ? 'desc' : 'asc'] : [key, 'asc'])
  const toggleSortG = (key) => setSortGestor(([k, d]) => k === key ? [k, d === 'asc' ? 'desc' : 'asc'] : [key, 'asc'])

  const isUltima   = idxAtual === competencias.length - 1
  const isPrimeira = idxAtual === 0
  // Sticky header style for dark-bg columns (passed via style prop to SortTh)
  const thSticky = { textAlign: 'left', minWidth: '160px', position: 'sticky', left: 0, background: '#1e3a5f', color: '#ffffff' }

  if (!dados.length) return <EmptyState msg="Sem dados disponíveis." />

  return (
    <div>
      {/* Controles */}
      <div className="flex gap-2 flex-wrap mb-3.5 items-center">
        <span className="text-[11px] text-slate-500 font-semibold">VISÃO:</span>
        <Pill label="Empreendimentos" active={visao === 'empreendimento'} onClick={() => setVisao('empreendimento')} />
        <Pill label="Gestores"        active={visao === 'gestor'}         onClick={() => setVisao('gestor')} />

        {visao === 'empreendimento' && <>
          <span className="text-[11px] text-slate-400 mx-1">|</span>
          <span className="text-[11px] text-slate-500 font-semibold">VERTICAL:</span>
          {verticais.map(v => (
            <Pill key={v} label={v === 'todos' ? 'Todas' : v}
              active={filtroVertical === v} onClick={() => setFiltroVertical(v)} />
          ))}
        </>}

        {/* Navegação de competência */}
        <div className="ml-auto flex items-center gap-1.5">
          <button
            onClick={() => setCompIdx(Math.max(0, idxAtual - 1))}
            disabled={isPrimeira}
            className={clsx(
              'px-2 py-[3px] rounded-md text-[13px] font-bold border border-slate-300 bg-transparent',
              isPrimeira ? 'text-slate-300 cursor-not-allowed' : 'text-slate-600 cursor-pointer'
            )}
          >‹</button>
          <span className="text-xs font-bold text-blue-600 min-w-[68px] text-center">
            {compAtual?.slice(0, 7) ?? '—'}
          </span>
          <button
            onClick={() => setCompIdx(Math.min(competencias.length - 1, idxAtual + 1))}
            disabled={isUltima}
            className={clsx(
              'px-2 py-[3px] rounded-md text-[13px] font-bold border border-slate-300 bg-transparent',
              isUltima ? 'text-slate-300 cursor-not-allowed' : 'text-slate-600 cursor-pointer'
            )}
          >›</button>
          {!isUltima && (
            <button
              onClick={() => setCompIdx(null)}
              className="px-2 py-[2px] rounded-md text-[10px] font-semibold border border-blue-200 bg-blue-50 text-blue-600 cursor-pointer"
            >
              último
            </button>
          )}
        </div>
      </div>

      {/* Legenda de movimento */}
      {compAnterior && (
        <div className="mb-2.5 text-[10px] text-slate-400 flex gap-4">
          <span>Movimento vs <strong className="text-slate-500">{compAnterior.slice(0,7)}</strong>:</span>
          <span><span className="text-emerald-600 font-bold">↑N</span> subiu N posições</span>
          <span><span className="text-red-600 font-bold">↓N</span> caiu N posições</span>
        </div>
      )}

      {/* ── TABELA EMPREENDIMENTOS ── */}
      {visao === 'empreendimento' && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr>
                <SortTh label="Empreendimento" sortKey="nome_empreendimento" sortState={sort} onSort={toggleSort} style={thSticky} />
                <SortTh label="Vertical"   sortKey="vertical"            sortState={sort} onSort={toggleSort} />
                <SortTh label="Tier"       sortKey="tier_vertical_mensal"       sortState={sort} onSort={toggleSort} info={INFO.tier} />
                <SortTh label={"Rank\nVert."} sortKey="ranking_vertical_acumulada" sortState={sort} onSort={toggleSort} info={INFO.rankVertical} />
                <SortTh label={"Rank\nGest."} sortKey="ranking_gestor_acumulada"   sortState={sort} onSort={toggleSort} info={INFO.rankGestor} />
                <SortTh label={"% Inadimp\nMensal"} sortKey="inadimplencia_mes_pct" sortState={sort} onSort={toggleSort} />
                <SortTh label={"Var.\nMoM"} sortKey="var_pct_mes"        sortState={sort} onSort={toggleSort} info="Variação vs mês anterior." />
                <SortTh label={"U6M\n(pond)"} sortKey="media_u6m_mensal_pct_pond" sortState={sort} onSort={toggleSort} info="Média ponderada últimos 6 meses." />
                <SortTh label={"U12M\n(pond)"} sortKey="media_u12m_mensal_pct_pond" sortState={sort} onSort={toggleSort} info="Média ponderada últimos 12 meses." />
                <SortTh label={"Média\nHist."} sortKey="media_hist_empreendimento_pond" sortState={sort} onSort={toggleSort} info={INFO.mediaHist} />
                <SortTh label="Tendência"  sortKey="tendencia_mensal"           sortState={sort} onSort={toggleSort} info={INFO.tendencia} />
                <SortTh label={"Part.\nVert."} sortKey="participacao_acumulada_vertical" sortState={sort} onSort={toggleSort} info="% da inadimplência da vertical." />
                <SortTh label={"Part.\nTotal"} sortKey="participacao_acumulada_total"    sortState={sort} onSort={toggleSort} info="% da inadimplência total do portfólio." />
              </tr>
            </thead>
            <tbody>
              {ordenadoEmprend.map((row, i) => {
                const tierSt = TIER_STYLE[row.tier_vertical_mensal] || {}
                const tendSt = TEND_STYLE[row.tendencia_mensal] || {}
                const isOdd  = i % 2 === 0
                const prev   = snapshotAnterior[row.nome_empreendimento]
                const corPct = pctCor(row.inadimplencia_mes_pct)
                return (
                  <tr key={i} className={isOdd ? 'bg-slate-50/50' : 'bg-white'}>
                    <td className={clsx(TD_ROW, 'font-semibold text-slate-800 sticky left-0 border-r border-slate-200', isOdd ? 'bg-slate-50' : 'bg-white')}>
                      {row.nome_empreendimento}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center text-slate-600')}>
                      {row.vertical ?? '—'}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center')}>
                      {row.tier_vertical_mensal ? (
                        <span className="px-[7px] py-[2px] rounded-[10px] text-[10px] font-bold"
                          style={{ background: tierSt.bg, color: tierSt.color, border: `1px solid ${tierSt.border}` }}>
                          {row.tier_vertical_mensal}
                        </span>
                      ) : '—'}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center font-bold text-slate-800')}>
                      {row.ranking_vertical_acumulada != null
                        ? <span>#{row.ranking_vertical_acumulada}<RankDelta atual={row.ranking_vertical_acumulada} anterior={prev?.ranking_vertical_acumulada} /></span>
                        : '—'}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center text-slate-600')}>
                      {row.ranking_gestor_acumulada != null
                        ? <span>#{row.ranking_gestor_acumulada}<RankDelta atual={row.ranking_gestor_acumulada} anterior={prev?.ranking_gestor_acumulada} /></span>
                        : '—'}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center font-bold')} style={{ color: corPct }}>
                      {fmtPct(row.inadimplencia_mes_pct)}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center text-[11px]')}
                      style={{ color: row.var_pct_mes > 0 ? '#dc2626' : row.var_pct_mes < 0 ? '#16a34a' : '#94a3b8' }}>
                      {row.var_pct_mes != null ? (row.var_pct_mes > 0 ? '+' : '') + fmtPct(row.var_pct_mes) : '—'}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center text-slate-700')}>
                      {fmtPct(row.media_u6m_mensal_pct_pond)}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center text-slate-700')}>
                      {fmtPct(row.media_u12m_mensal_pct_pond)}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center text-slate-500 text-[11px]')}>
                      {fmtPct(row.media_hist_empreendimento_pond)}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center')}>
                      {row.tendencia_mensal
                        ? <span className="font-bold" style={{ color: tendSt.color }}>{tendSt.icon} {row.tendencia_mensal}</span>
                        : '—'}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center text-slate-500 text-[11px]')}>
                      {row.participacao_acumulada_vertical != null ? fmtPct(row.participacao_acumulada_vertical) : '—'}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center text-slate-500 text-[11px]')}>
                      {row.participacao_acumulada_total != null ? fmtPct(row.participacao_acumulada_total) : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ── TABELA GESTORES ── */}
      {visao === 'gestor' && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr>
                <SortTh label="Rank"   sortKey="ranking" sortState={sortGestor} onSort={toggleSortG} style={{ minWidth: '60px' }} />
                <SortTh label="Gestor" sortKey="gestor"  sortState={sortGestor} onSort={toggleSortG}
                  style={{ textAlign: 'left', minWidth: '140px', position: 'sticky', left: 0, background: '#1e3a5f', color: '#ffffff' }} />
                <SortTh label="Tier"       sortKey="tier"                 sortState={sortGestor} onSort={toggleSortG} info={INFO.tierGestor} />
                <SortTh label={"# Emprend."} sortKey="nEmprend"           sortState={sortGestor} onSort={toggleSortG} />
                <SortTh label={"% Inadimp\nMensal"} sortKey="pct_inadimplencia_mes" sortState={sortGestor} onSort={toggleSortG} />
                <SortTh label={"Var.\nMoM"} sortKey="var_pct_mes"         sortState={sortGestor} onSort={toggleSortG} />
                <SortTh label={"U6M\n(pond)"} sortKey="media_u6m"         sortState={sortGestor} onSort={toggleSortG} info="Média ponderada do gestor — últimos 6 meses." />
                <SortTh label={"U12M\n(pond)"} sortKey="media_u12m"       sortState={sortGestor} onSort={toggleSortG} />
                <SortTh label={"Média\nHist."} sortKey="media_hist"        sortState={sortGestor} onSort={toggleSortG} info={INFO.mediaHist} />
                <SortTh label="Tendência"   sortKey="tendencia"            sortState={sortGestor} onSort={toggleSortG} info={INFO.tendencia} />
                <SortTh label={"Part.\nTotal"} sortKey="participacao_inadimplencia_total" sortState={sortGestor} onSort={toggleSortG} />
              </tr>
            </thead>
            <tbody>
              {ordenadoGestor.map((row, i) => {
                const tendSt  = TEND_STYLE[row.tendencia] || {}
                const tierStG = TIER_STYLE[row.tier] || {}
                const isOdd   = i % 2 === 0
                const corPct  = pctCor(row.pct_inadimplencia_mes)
                const prevRank = gestorAnteriorMap[row.gestor]
                return (
                  <tr key={i} className={isOdd ? 'bg-slate-50/50' : 'bg-white'}>
                    <td className={clsx(TD_ROW, 'text-center font-extrabold text-slate-800')}>
                      #{row.ranking}<RankDelta atual={row.ranking} anterior={prevRank} />
                    </td>
                    <td className={clsx(TD_ROW, 'font-bold text-slate-800 sticky left-0 border-r border-slate-200', isOdd ? 'bg-slate-50' : 'bg-white')}>
                      {row.gestor}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center')}>
                      {row.tier ? (
                        <span className="px-[7px] py-[2px] rounded-[10px] text-[10px] font-bold"
                          style={{ background: tierStG.bg, color: tierStG.color, border: `1px solid ${tierStG.border}` }}>
                          {row.tier}
                        </span>
                      ) : '—'}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center text-slate-600')}>{row.nEmprend}</td>
                    <td className={clsx(TD_ROW, 'text-center font-bold')} style={{ color: corPct }}>
                      {fmtPct(row.pct_inadimplencia_mes)}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center text-[11px]')}
                      style={{ color: row.var_pct_mes > 0 ? '#dc2626' : row.var_pct_mes < 0 ? '#16a34a' : '#94a3b8' }}>
                      {row.var_pct_mes != null ? (row.var_pct_mes > 0 ? '+' : '') + fmtPct(row.var_pct_mes) : '—'}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center text-slate-700')}>{fmtPct(row.media_u6m)}</td>
                    <td className={clsx(TD_ROW, 'text-center text-slate-700')}>{fmtPct(row.media_u12m)}</td>
                    <td className={clsx(TD_ROW, 'text-center text-slate-500 text-[11px]')}>{fmtPct(row.media_hist)}</td>
                    <td className={clsx(TD_ROW, 'text-center')}>
                      {row.tendencia
                        ? <span className="font-bold" style={{ color: tendSt.color }}>{tendSt.icon} {row.tendencia}</span>
                        : '—'}
                    </td>
                    <td className={clsx(TD_ROW, 'text-center text-slate-500 text-[11px]')}>
                      {row.participacao_inadimplencia_total != null ? fmtPct(row.participacao_inadimplencia_total) : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
//  ABA 2: COMPARATIVO
// ══════════════════════════════════════════════════════════════════════════════
function Comparativo({ dados }) {
  const [modo, setModo] = useState('empreendimento')
  const [selecionados, setSelecionados] = useState([])

  const opcoes = useMemo(() => {
    const key = modo === 'gestor' ? 'gestor' : 'nome_empreendimento'
    return [...new Set(dados.map(r => r[key]).filter(Boolean))].sort()
  }, [dados, modo])

  const ativas = useMemo(
    () => selecionados.length ? selecionados : opcoes.slice(0, 5),
    [selecionados, opcoes]
  )

  const handleModo = (m) => { setModo(m); setSelecionados([]) }
  const toggleSel  = (v) => setSelecionados(prev =>
    prev.includes(v) ? prev.filter(x => x !== v) : [...prev, v])

  const ultimaComp = useMemo(() => {
    if (!dados.length) return null
    return dados.reduce((max, r) => r.competencia > max ? r.competencia : max, dados[0].competencia)
  }, [dados])

  const todasComp = useMemo(() => {
    const s = new Set(dados.map(r => r.competencia.slice(0, 7)))
    return Array.from(s).sort()
  }, [dados])

  const chartData = useMemo(() => {
    const key = modo === 'gestor' ? 'gestor' : 'nome_empreendimento'
    return todasComp.map(comp => {
      const ponto = { comp }
      ativas.forEach(val => {
        const linhas = dados.filter(r => r[key] === val && r.competencia.slice(0, 7) === comp)
        const n = linhas.filter(r => r.inadimplencia_mes_pct != null).length
        ponto[val] = n > 0
          ? +(linhas.reduce((s, r) => s + (r.inadimplencia_mes_pct || 0), 0) / n * 100).toFixed(4)
          : null
      })
      return ponto
    })
  }, [dados, ativas, todasComp, modo])

  const snapshots = useMemo(() => {
    const key = modo === 'gestor' ? 'gestor' : 'nome_empreendimento'
    return ativas.map(val => {
      const linhas = dados.filter(r => r[key] === val && r.competencia === ultimaComp)
      if (!linhas.length) return { _label: val }
      if (modo === 'gestor') {
        const n = linhas.length
        const avgPct  = linhas.reduce((s, r) => s + (r.inadimplencia_mes_pct || 0), 0) / n
        const avgU6m  = linhas.reduce((s, r) => s + (r.media_u6m_gestor_pond || 0), 0) / n
        const avgU12m = linhas.reduce((s, r) => s + (r.media_u12m_gestor_pond || 0), 0) / n
        const avgHist = linhas.reduce((s, r) => s + (r.media_hist_gestor_pond || 0), 0) / n
        const tc = {}
        linhas.forEach(r => { if (r.tendencia_mensal) tc[r.tendencia_mensal] = (tc[r.tendencia_mensal] || 0) + 1 })
        const tendencia = Object.entries(tc).sort(([,a],[,b]) => b-a)[0]?.[0] ?? null
        return { _label: val, pct_inadimplencia_mes: avgPct, media_u6m: avgU6m,
          media_u12m: avgU12m, media_hist: avgHist, tendencia, nEmprend: n }
      }
      const row = linhas[0]
      return { _label: val, ...row, media_u6m: row.media_u6m_mensal_pct_pond,
        media_u12m: row.media_u12m_mensal_pct_pond, media_hist: row.media_hist_empreendimento_pond }
    })
  }, [dados, ativas, ultimaComp, modo])

  if (!dados.length) return <EmptyState msg="Sem dados disponíveis." />

  return (
    <div className="flex gap-5 min-h-[400px]">
      {/* Painel de seleção */}
      <div className="w-[230px] shrink-0">
        <div className="flex gap-1.5 mb-2.5">
          <Pill label="Empreendimentos" active={modo === 'empreendimento'} onClick={() => handleModo('empreendimento')} />
          <Pill label="Gestores"        active={modo === 'gestor'}         onClick={() => handleModo('gestor')} />
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 overflow-y-auto max-h-[560px]">
          <div className="text-[10px] font-bold text-slate-400 tracking-[0.5px] mb-2">
            {selecionados.length ? `SELECIONADOS (${selecionados.length})` : 'TOP 5 (padrão)'}
          </div>
          {opcoes.map(nome => {
            const sel = selecionados.includes(nome)
            const emAtivas = ativas.includes(nome)
            return (
              <div
                key={nome}
                onClick={() => toggleSel(nome)}
                className="flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer mb-[3px]"
                style={{
                  background: emAtivas ? 'rgba(26,110,232,0.08)' : 'transparent',
                  border: emAtivas ? '1px solid rgba(26,110,232,0.3)' : '1px solid transparent',
                }}
              >
                <div
                  className="w-3.5 h-3.5 rounded-[3px] shrink-0 flex items-center justify-center border-2"
                  style={{
                    background: sel ? '#1A6EE8' : 'transparent',
                    borderColor: sel ? '#1A6EE8' : '#cbd5e1',
                  }}
                >
                  {sel && <span className="text-white text-[9px]">✓</span>}
                </div>
                <span className={clsx('text-[11px] leading-[1.3]', emAtivas ? 'text-slate-800' : 'text-slate-400')}>
                  {nome}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Área de conteúdo */}
      <div className="flex-1 overflow-hidden">
        <div className="mb-5">
          <div className="text-[11px] font-semibold text-slate-500 mb-2 tracking-[0.4px]">
            EVOLUÇÃO — % INADIMPLÊNCIA MENSAL
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={chartData} margin={{ top: 4, right: 16, bottom: 4, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="comp" tick={{ fill: '#94a3b8', fontSize: 10 }} tickLine={false} />
              <YAxis tickFormatter={v => v + '%'} tick={{ fill: '#94a3b8', fontSize: 10 }} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: '11px', color: '#64748b' }} />
              {ativas.map((nome, idx) => (
                <Line key={nome} type="monotone" dataKey={nome}
                  stroke={LINHA_CORES[idx % LINHA_CORES.length]}
                  dot={false} strokeWidth={2} connectNulls={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Tabela comparativa */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-100">
                {[modo === 'gestor' ? 'Gestor' : 'Empreendimento',
                  modo === 'gestor' ? '# Emprend.' : 'Tier',
                  '% Mês', 'U6M', 'U12M', 'Hist.', 'Tendência'].map(h => (
                  <th key={h} className={clsx(
                    'py-[7px] px-[9px] text-[10px] font-bold text-slate-600 border-b-2 border-slate-200',
                    h === (modo === 'gestor' ? 'Gestor' : 'Empreendimento') ? 'text-left' : 'text-center'
                  )}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {snapshots.map((row, i) => {
                const tierSt = TIER_STYLE[row.tier_vertical_mensal] || {}
                const tendSt = TEND_STYLE[row.tendencia] || {}
                const pct    = row.pct_inadimplencia_mes
                const corP   = pctCor(pct)
                return (
                  <tr
                    key={i}
                    className={i % 2 === 0 ? 'bg-slate-50' : 'bg-white'}
                    style={{ borderLeft: `3px solid ${LINHA_CORES[i % LINHA_CORES.length]}` }}
                  >
                    <td className="py-[7px] px-[9px] font-semibold text-slate-800">{row._label}</td>
                    <td className="py-[7px] px-[9px] text-center">
                      {modo === 'gestor'
                        ? <span className="text-slate-600">{row.nEmprend}</span>
                        : row.tier_vertical_mensal
                          ? <span className="px-1.5 py-[2px] rounded-lg text-[10px] font-bold"
                              style={{ background: tierSt.bg, color: tierSt.color }}>{row.tier_vertical_mensal}</span>
                          : '—'
                      }
                    </td>
                    <td className="py-[7px] px-[9px] text-center font-bold" style={{ color: corP }}>{fmtPct(pct)}</td>
                    <td className="py-[7px] px-[9px] text-center text-slate-700">{fmtPct(row.media_u6m)}</td>
                    <td className="py-[7px] px-[9px] text-center text-slate-700">{fmtPct(row.media_u12m)}</td>
                    <td className="py-[7px] px-[9px] text-center text-slate-500">{fmtPct(row.media_hist)}</td>
                    <td className="py-[7px] px-[9px] text-center">
                      {row.tendencia
                        ? <span className="font-bold" style={{ color: tendSt.color }}>{tendSt.icon} {row.tendencia}</span>
                        : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
//  ABA 3: EVOLUÇÃO TEMPORAL
// ══════════════════════════════════════════════════════════════════════════════
const DIMENSOES = [
  { key: 'nome_empreendimento', label: 'Empreendimento' },
  { key: 'gestor',              label: 'Gestor' },
  { key: 'vertical',            label: 'Vertical' },
  { key: 'cluster',             label: 'Cluster' },
]

function EvolucaoTemporal({ dados }) {
  const [dim, setDim]             = useState('vertical')
  const [selValues, setSelValues] = useState([])

  const valoresDisponiveis = useMemo(() =>
    [...new Set(dados.map(r => r[dim]).filter(Boolean))].sort(), [dados, dim])

  const handleDim = (d) => { setDim(d); setSelValues([]) }
  const toggleVal = (v) => setSelValues(prev =>
    prev.includes(v) ? prev.filter(x => x !== v) : [...prev, v])

  const ativas = selValues.length ? selValues : valoresDisponiveis.slice(0, 6)

  const seriesAgregadas = useMemo(() => {
    return ativas.map(val => {
      const linhas = dados.filter(r => r[dim] === val).sort((a, b) => a.competencia.localeCompare(b.competencia))
      const byComp = {}
      linhas.forEach(r => {
        const c = r.competencia.slice(0, 7)
        if (!byComp[c]) byComp[c] = { sum: 0, count: 0 }
        if (r.inadimplencia_mes_pct != null) { byComp[c].sum += r.inadimplencia_mes_pct; byComp[c].count++ }
      })
      return {
        val,
        serie: Object.entries(byComp).sort(([a],[b]) => a.localeCompare(b)).map(([comp, v]) => ({
          comp, pct: v.count > 0 ? +(((v.sum / v.count) * 100).toFixed(4)) : null,
        })),
      }
    })
  }, [dados, dim, ativas])

  const todasComp = useMemo(() => {
    const s = new Set(dados.map(r => r.competencia.slice(0, 7)))
    return Array.from(s).sort()
  }, [dados])

  const chartData = useMemo(() => {
    return todasComp.map(comp => {
      const ponto = { comp }
      seriesAgregadas.forEach(({ val, serie }) => {
        const found = serie.find(s => s.comp === comp)
        ponto[val] = found?.pct ?? null
      })
      return ponto
    })
  }, [todasComp, seriesAgregadas])

  if (!dados.length) return <EmptyState msg="Sem dados disponíveis." />

  return (
    <div>
      <div className="flex gap-1.5 mb-3.5 items-center">
        <span className="text-[11px] text-slate-500 font-semibold mr-1">AGRUPAR POR:</span>
        {DIMENSOES.map(d => (
          <Pill key={d.key} label={d.label} active={dim === d.key} onClick={() => handleDim(d.key)} />
        ))}
      </div>

      <div className="flex gap-1.5 flex-wrap mb-4">
        {valoresDisponiveis.map((v) => {
          const idx = valoresDisponiveis.indexOf(v)
          const sel = ativas.includes(v)
          return (
            <button key={v} onClick={() => toggleVal(v)}
              className="px-2.5 py-[3px] rounded-lg text-[11px] font-semibold cursor-pointer"
              style={{
                border: `1px solid ${sel ? LINHA_CORES[idx % LINHA_CORES.length] : '#cbd5e1'}`,
                background: sel ? `${LINHA_CORES[idx % LINHA_CORES.length]}18` : 'transparent',
                color: sel ? '#1e293b' : '#94a3b8',
              }}
            >{v}</button>
          )
        })}
        {selValues.length > 0 && (
          <button onClick={() => setSelValues([])}
            className="px-2.5 py-[3px] rounded-lg text-[11px] border border-slate-300 bg-transparent text-slate-400 cursor-pointer">
            limpar
          </button>
        )}
      </div>

      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={chartData} margin={{ top: 4, right: 20, bottom: 4, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="comp" tick={{ fill: '#94a3b8', fontSize: 10 }} tickLine={false} />
          <YAxis tickFormatter={v => v + '%'} tick={{ fill: '#94a3b8', fontSize: 10 }} tickLine={false} axisLine={false} />
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ fontSize: '11px', color: '#64748b', paddingTop: '8px' }} />
          {ativas.map((val) => {
            const idx = valoresDisponiveis.indexOf(val)
            return (
              <Line key={val} type="monotone" dataKey={val}
                stroke={LINHA_CORES[idx % LINHA_CORES.length]}
                dot={false} strokeWidth={2} connectNulls={false} />
            )
          })}
        </LineChart>
      </ResponsiveContainer>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="bg-slate-100">
              <th className="py-[7px] px-2.5 text-left text-slate-600 text-[10px] font-bold border-b-2 border-slate-200">Mês</th>
              {ativas.map((val) => {
                const idx = valoresDisponiveis.indexOf(val)
                return (
                  <th key={val} className="py-[7px] px-2.5 text-center text-[10px] font-bold border-b-2 border-slate-200"
                    style={{ color: LINHA_CORES[idx % LINHA_CORES.length] }}>
                    {val}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {chartData.slice(-24).map((row, i) => (
              <tr key={i} className={i % 2 === 0 ? 'bg-slate-50/50' : 'bg-white'}>
                <td className="py-[5px] px-2.5 text-slate-600 font-semibold">{row.comp}</td>
                {ativas.map(val => {
                  const v = row[val]
                  const cor = v == null ? '#94a3b8' : v > 10 ? '#dc2626' : v > 5 ? '#d97706' : '#16a34a'
                  return (
                    <td key={val} className="py-[5px] px-2.5 text-center" style={{ color: cor }}>
                      {v != null ? v.toFixed(2) + '%' : '—'}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Estado vazio ──────────────────────────────────────────────────────────────
function EmptyState({ msg }) {
  return (
    <div className="py-10 px-10 text-center text-slate-400 text-[13px]">{msg}</div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
//  COMPONENTE PRINCIPAL
// ══════════════════════════════════════════════════════════════════════════════
const ABAS = [
  { key: 'ranking',     label: 'Ranking Geral' },
  { key: 'comparativo', label: 'Comparativo' },
  { key: 'evolucao',    label: 'Evolução Temporal' },
]

export function AnaliseDesempenho({ dados = [], loading = false }) {
  const [aba, setAba] = useState('ranking')

  return (
    <div className="border border-slate-200 rounded-xl bg-white shadow-sm overflow-hidden">
      {/* Cabeçalho */}
      <div className="flex justify-between items-center px-[18px] py-[13px] bg-slate-50 border-b border-slate-200">
        <span className="text-slate-800 text-[13px] font-bold uppercase tracking-[0.5px]">
          Análise de Inadimplência
        </span>
        <span className="text-[10px] text-slate-400">
          {dados.length} registros
        </span>
      </div>

      <div className="px-[18px] py-5">
        {/* Abas */}
        <div className="flex mb-5 border-b-2 border-slate-200">
          {ABAS.map(a => (
            <button
              key={a.key}
              onClick={() => setAba(a.key)}
              className={clsx(
                'px-5 py-2 text-[11px] font-bold tracking-[0.3px] bg-transparent border-none cursor-pointer mb-[-2px] border-b-2',
                aba === a.key
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500'
              )}
            >
              {a.label}
            </button>
          ))}
          {loading && (
            <div className="ml-auto flex items-center pb-2">
              <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <span className="inline-block w-3 h-3 border-2 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
                Carregando…
              </span>
            </div>
          )}
        </div>

        {/* Conteúdo */}
        {loading && dados.length === 0
          ? <LoadingSkeleton />
          : (
            <>
              {aba === 'ranking'     && <RankingGeral    dados={dados} />}
              {aba === 'comparativo' && <Comparativo     dados={dados} />}
              {aba === 'evolucao'    && <EvolucaoTemporal dados={dados} />}
            </>
          )
        }
      </div>
    </div>
  )
}
