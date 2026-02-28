// src/components/RankingCards.jsx
import { useState, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'

// ── helpers ───────────────────────────────────────────────────────────────────
const fmtPct = (v) => (v == null || isNaN(v)) ? '—' : (v * 100).toFixed(2) + '%'
const pctCor = (v) => v == null ? '#94a3b8' : v > 0.10 ? '#dc2626' : v > 0.05 ? '#d97706' : '#16a34a'
const avg = (arr) => {
  const v = arr.filter(x => x != null && !isNaN(x))
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null
}

// ── config ────────────────────────────────────────────────────────────────────
const TIER_CFG = [
  { key: 'TIER 1 - Performance Superior', label: 'TIER 1', sub: 'Performance Superior', bg: '#dcfce7', color: '#166534', border: '#bbf7d0' },
  { key: 'TIER 2 - Dentro do Padrão',     label: 'TIER 2', sub: 'Dentro do Padrão',     bg: '#fef9c3', color: '#854d0e', border: '#fde68a' },
  { key: 'TIER 3 - Performance Crítica',  label: 'TIER 3', sub: 'Performance Crítica',  bg: '#fee2e2', color: '#991b1b', border: '#fecaca' },
]

const TEND_CFG = [
  { key: 'MELHORA', label: 'Melhora', icon: '↓', bg: '#dcfce7', color: '#166534', border: '#bbf7d0' },
  { key: 'ESTÁVEL', label: 'Estável', icon: '→', bg: '#fef9c3', color: '#854d0e', border: '#fde68a' },
  { key: 'PIORA',   label: 'Piora',   icon: '↑', bg: '#fee2e2', color: '#991b1b', border: '#fecaca' },
]

// ── tooltip texts ─────────────────────────────────────────────────────────────
const INFO_MEDIA = `Médias ponderadas de inadimplência dos empreendimentos no filtro ativo, no último fechamento disponível.

U12M: média ponderada dos últimos 12 meses — métrica base do Tier e do Ranking.
U6M: média ponderada dos últimos 6 meses — sinal mais recente de tendência.
Histórica: acumulado desde o início — referência de longo prazo.`

const INFO_RANK = `Posição no ranking vertical, ordenado pela U12M ponderada (últimos 12 meses). #1 = menor U12M = melhor desempenho recente.

Melhor: menor rank entre os empreendimentos do filtro.
Pior: maior rank entre os empreendimentos do filtro.
Participação: soma da participação na inadimplência total do portfólio.`

const INFO_TIER = `Classificação baseada no Z-score da U12M ponderada vs benchmark U12M da vertical no mesmo mês.

TIER 1 — Performance Superior 🟢
Z-score ≤ −1: U12M ≥ 1 desvio padrão abaixo da média dos peers.

TIER 2 — Dentro do Padrão 🟡
−1 < Z-score < 1: dentro do intervalo esperado da vertical.

TIER 3 — Performance Crítica 🔴
Z-score ≥ 1: U12M ≥ 1 desvio padrão acima da média dos peers.`

const INFO_TEND = `Comparação entre U6M e U12M ponderados do empreendimento:

• MELHORA ↓: U6M < U12M × 0,95 (>5% abaixo)
• ESTÁVEL →: variação dentro de ±5%
• PIORA ↑: U6M > U12M × 1,05 (>5% acima)`

// ── InfoBubble ────────────────────────────────────────────────────────────────
function InfoBubble({ text }) {
  const [rect, setRect] = useState(null)
  const ref = useRef(null)
  return (
    <span ref={ref} className="inline-flex items-center ml-[5px] align-middle">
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
          fontSize: '11.5px', lineHeight: 1.65, width: '270px',
          zIndex: 99999, boxShadow: '0 10px 30px rgba(0,0,0,0.55)',
          whiteSpace: 'pre-line', pointerEvents: 'none',
        }}>{text}</div>,
        document.body
      )}
    </span>
  )
}

// ── CardShell ─────────────────────────────────────────────────────────────────
function CardShell({ title, accentColor = '#94a3b8', info, children }) {
  return (
    <div
      className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 shadow-sm flex flex-col"
      style={{ borderLeftWidth: '3px', borderLeftColor: accentColor }}
    >
      <div className="flex items-center mb-3.5">
        <span className="text-slate-500 text-[11px] font-bold uppercase tracking-[0.6px]">
          {title}
        </span>
        {info && <InfoBubble text={info} />}
      </div>
      {children}
    </div>
  )
}

// ── MetaRow ───────────────────────────────────────────────────────────────────
function MetaRow({ label, value, color = '#475569' }) {
  return (
    <div className="flex justify-between items-center py-[3px]">
      <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-[0.4px]">
        {label}
      </span>
      <span className="text-xs font-bold" style={{ color }}>
        {value}
      </span>
    </div>
  )
}

// ── DistRow ───────────────────────────────────────────────────────────────────
function DistRow({ cfg, count, total, empreendimentos }) {
  const [rect, setRect] = useState(null)
  const ref = useRef(null)
  const pct = total > 0 ? Math.round(count / total * 100) : 0

  return (
    <div
      ref={ref}
      onMouseEnter={() => count > 0 && ref.current && setRect(ref.current.getBoundingClientRect())}
      onMouseLeave={() => setRect(null)}
      className="flex items-center gap-2 py-[5px] px-[6px] rounded-[7px] transition-colors duration-[120ms]"
      style={{ background: rect ? cfg.bg + '55' : 'transparent' }}
    >
      {/* Badge */}
      <span
        className="shrink-0 min-w-[72px] px-[7px] py-[3px] rounded-[7px] text-[10px] font-bold text-center leading-[1.35]"
        style={{
          background: cfg.bg,
          color: cfg.color,
          border: `1px solid ${cfg.border}`,
          opacity: count === 0 ? 0.4 : 1,
        }}
      >
        {cfg.icon && <span className="mr-[2px]">{cfg.icon}</span>}
        {cfg.label}
        {cfg.sub && (
          <span className="block text-[8px] font-semibold tracking-[0.2px] opacity-85">
            {cfg.sub}
          </span>
        )}
      </span>

      {/* Count */}
      <span
        className="text-[20px] font-extrabold leading-none min-w-[20px]"
        style={{ color: count === 0 ? '#cbd5e1' : cfg.color }}
      >
        {count}
      </span>

      {/* Percent */}
      <span className="text-[10px] font-semibold min-w-[26px]" style={{ color: count === 0 ? '#e2e8f0' : '#94a3b8' }}>
        {pct}%
      </span>

      {/* Bar */}
      <div className="flex-1 h-[5px] bg-slate-100 rounded overflow-hidden">
        <div
          className="h-full rounded transition-[width] duration-300"
          style={{
            width: `${pct}%`,
            background: cfg.color,
            opacity: count === 0 ? 0 : 0.5,
          }}
        />
      </div>

      {/* Portal hover tooltip */}
      {rect && count > 0 && createPortal(
        <div style={{
          position: 'fixed',
          left: rect.left,
          top: rect.top - 8,
          transform: 'translateY(-100%)',
          background: '#001840',
          color: '#e2e8f0',
          padding: '10px 14px',
          borderRadius: '8px',
          fontSize: '11px',
          lineHeight: 1.75,
          zIndex: 99999,
          pointerEvents: 'none',
          boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
          minWidth: '180px',
          maxWidth: '320px',
        }}>
          <div style={{
            fontWeight: '700', color: '#93c5fd',
            marginBottom: '5px', fontSize: '10px',
            textTransform: 'uppercase', letterSpacing: '0.5px',
          }}>
            {empreendimentos.length} empreendimento{empreendimentos.length !== 1 ? 's' : ''}
          </div>
          {empreendimentos.map((e, i) => (
            <div key={i} style={{ color: '#e2e8f0' }}>• {e}</div>
          ))}
        </div>,
        document.body
      )}
    </div>
  )
}

// ── Empty placeholder ─────────────────────────────────────────────────────────
function EmptyHero() {
  return (
    <span className="text-[30px] font-extrabold text-slate-200 tracking-[-0.5px]">—</span>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
//  MAIN EXPORT
// ══════════════════════════════════════════════════════════════════════════════
export function RankingCards({ dados }) {
  const latestSnap = useMemo(() => {
    if (!dados.length) return []
    const comps = [...new Set(dados.map(r => r.competencia))].sort()
    const latest = comps[comps.length - 1]
    return dados.filter(r => r.competencia === latest)
  }, [dados])

  const medias = useMemo(() => {
    if (!latestSnap.length) return null
    return {
      u12m: avg(latestSnap.map(r => r.media_u12m_mensal_pct_pond)),
      u6m:  avg(latestSnap.map(r => r.media_u6m_mensal_pct_pond)),
      hist: avg(latestSnap.map(r => r.media_hist_empreendimento_pond)),
    }
  }, [latestSnap])

  const rankInfo = useMemo(() => {
    if (!latestSnap.length) return null
    const ranks = latestSnap.map(r => r.ranking_vertical_acumulada).filter(v => v != null).sort((a, b) => a - b)
    const part  = latestSnap.reduce((s, r) => s + (r.participacao_acumulada_total || 0), 0)
    return {
      n:    latestSnap.length,
      best: ranks[0] ?? null,
      worst: ranks[ranks.length - 1] ?? null,
      part,
    }
  }, [latestSnap])

  const tierDist = useMemo(() => {
    if (!latestSnap.length) return null
    const map = {}
    latestSnap.forEach(r => {
      const k = r.tier_vertical_mensal || '—'
      if (!map[k]) map[k] = []
      map[k].push(r.nome_empreendimento)
    })
    return { map, total: latestSnap.length }
  }, [latestSnap])

  const tendDist = useMemo(() => {
    if (!latestSnap.length) return null
    const map = {}
    latestSnap.forEach(r => {
      const k = r.tendencia_mensal || '—'
      if (!map[k]) map[k] = []
      map[k].push(r.nome_empreendimento)
    })
    return { map, total: latestSnap.length }
  }, [latestSnap])

  return (
    <div className="grid grid-cols-4 gap-4 mb-5">

      {/* ── Card 1 — Inadimplência Média ────────────────────────────────── */}
      <CardShell
        title="Inadimplência Média"
        accentColor={medias ? pctCor(medias.u12m) : '#e2e8f0'}
        info={INFO_MEDIA}
      >
        <div className="mb-3">
          <span className="block text-[9px] text-slate-400 font-bold uppercase tracking-[0.5px] mb-[3px]">
            U12M
          </span>
          {medias
            ? <span className="text-[30px] font-extrabold leading-none tracking-[-0.5px]" style={{ color: pctCor(medias.u12m) }}>
                {fmtPct(medias.u12m)}
              </span>
            : <EmptyHero />
          }
        </div>
        <div className="border-t border-slate-100 pt-2.5 flex flex-col gap-0.5">
          <MetaRow label="U6M"             value={medias ? fmtPct(medias.u6m)  : '—'} color={medias ? pctCor(medias.u6m)  : '#cbd5e1'} />
          <MetaRow label="Média Histórica" value={medias ? fmtPct(medias.hist) : '—'} color={medias ? pctCor(medias.hist) : '#cbd5e1'} />
        </div>
      </CardShell>

      {/* ── Card 2 — Posição no Ranking ─────────────────────────────────── */}
      <CardShell
        title="Posição no Ranking"
        accentColor={rankInfo ? '#1A6EE8' : '#e2e8f0'}
        info={INFO_RANK}
      >
        <div className="mb-3">
          <span className="block text-[9px] text-slate-400 font-bold uppercase tracking-[0.5px] mb-[3px]">
            Empreendimentos
          </span>
          {rankInfo
            ? <span className="text-[30px] font-extrabold text-blue-600 leading-none">
                {rankInfo.n}
              </span>
            : <EmptyHero />
          }
        </div>
        <div className="border-t border-slate-100 pt-2.5 flex flex-col gap-0.5">
          <MetaRow label="Melhor rank"          value={rankInfo?.best  != null ? `#${rankInfo.best}`  : '—'} color="#16a34a" />
          <MetaRow label="Pior rank"            value={rankInfo?.worst != null ? `#${rankInfo.worst}` : '—'} color="#dc2626" />
          <MetaRow label="Part. inadimp. total" value={rankInfo ? fmtPct(rankInfo.part) : '—'} color="#475569" />
        </div>
      </CardShell>

      {/* ── Card 3 — Tier ───────────────────────────────────────────────── */}
      <CardShell
        title="Tier"
        accentColor={tierDist ? '#7c3aed' : '#e2e8f0'}
        info={INFO_TIER}
      >
        {tierDist ? (
          <div className="flex flex-col gap-[3px]">
            {TIER_CFG.map(cfg => (
              <DistRow
                key={cfg.key}
                cfg={cfg}
                count={(tierDist.map[cfg.key] || []).length}
                total={tierDist.total}
                empreendimentos={tierDist.map[cfg.key] || []}
              />
            ))}
          </div>
        ) : (
          <EmptyHero />
        )}
      </CardShell>

      {/* ── Card 4 — Tendência ──────────────────────────────────────────── */}
      <CardShell
        title="Tendência"
        accentColor={tendDist ? '#0891b2' : '#e2e8f0'}
        info={INFO_TEND}
      >
        {tendDist ? (
          <div className="flex flex-col gap-[3px]">
            {TEND_CFG.map(cfg => (
              <DistRow
                key={cfg.key}
                cfg={cfg}
                count={(tendDist.map[cfg.key] || []).length}
                total={tendDist.total}
                empreendimentos={tendDist.map[cfg.key] || []}
              />
            ))}
          </div>
        ) : (
          <EmptyHero />
        )}
      </CardShell>

    </div>
  )
}
