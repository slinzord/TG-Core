// src/components/VisaoGeral.jsx
import { useState, useMemo } from 'react'
import { clsx } from 'clsx'
import { formatarData } from '../utils/dataUtils'
import { LoadingSpinner } from './LoadingSpinner'

// ── Constantes de estilo ──────────────────────────────────────────────────────
const TIER_CFG = {
  'TIER 1 - Performance Superior': { label: 'T1', fullLabel: 'Tier 1', bg: '#dcfce7', color: '#166534', border: '#bbf7d0' },
  'TIER 2 - Dentro do Padrão':     { label: 'T2', fullLabel: 'Tier 2', bg: '#fef9c3', color: '#854d0e', border: '#fde68a' },
  'TIER 3 - Performance Crítica':  { label: 'T3', fullLabel: 'Tier 3', bg: '#fee2e2', color: '#991b1b', border: '#fecaca' },
}
const TEND_CFG = {
  'MELHORA': { icon: '↓', label: 'Melhora', color: '#166534', bg: '#dcfce7', border: '#bbf7d0' },
  'ESTÁVEL': { icon: '→', label: 'Estável', color: '#854d0e', bg: '#fef9c3', border: '#fde68a' },
  'PIORA':   { icon: '↑', label: 'Piora',   color: '#991b1b', bg: '#fee2e2', border: '#fecaca' },
}
const TIER_KEYS = Object.keys(TIER_CFG)
const TIER_SCORE = { 'TIER 3 - Performance Crítica': 3, 'TIER 2 - Dentro do Padrão': 2, 'TIER 1 - Performance Superior': 1 }
const TEND_SCORE = { 'PIORA': 2, 'ESTÁVEL': 1, 'MELHORA': 0 }

function inadimplCor(pct) {
  if (pct > 10) return '#ef4444'
  if (pct > 5)  return '#f59e0b'
  return '#10b981'
}

function fmtPct(v) {
  if (v == null || isNaN(v)) return '—'
  return (v * 100).toFixed(1) + '%'
}

// ── Helpers de agregação ──────────────────────────────────────────────────────
function agregaRows(rows) {
  const total = rows.length
  const tier1 = rows.filter(r => r.tier_vertical_mensal === 'TIER 1 - Performance Superior').length
  const tier2 = rows.filter(r => r.tier_vertical_mensal === 'TIER 2 - Dentro do Padrão').length
  const tier3 = rows.filter(r => r.tier_vertical_mensal === 'TIER 3 - Performance Crítica').length
  const melhora = rows.filter(r => r.tendencia_mensal === 'MELHORA').length
  const estaveis = rows.filter(r => r.tendencia_mensal === 'ESTÁVEL').length
  const piora = rows.filter(r => r.tendencia_mensal === 'PIORA').length
  const avgU12M = total
    ? rows.reduce((s, r) => s + (r.media_u12m_mensal_pct_pond || 0), 0) / total
    : 0
  const tendDominante = melhora >= piora && melhora >= estaveis
    ? 'MELHORA'
    : piora >= melhora && piora >= estaveis
      ? 'PIORA'
      : 'ESTÁVEL'
  return { total, tier1, tier2, tier3, melhora, estaveis, piora, avgU12M, tendDominante }
}

// ── SectionLabel ──────────────────────────────────────────────────────────────
function SectionLabel({ label, sub }) {
  return (
    <div className="flex items-center gap-2.5 mb-4">
      <span className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.8px] whitespace-nowrap">
        {label}
      </span>
      {sub && (
        <span className="text-slate-400 text-[10px] tracking-[0.3px]">
          {sub}
        </span>
      )}
      <div className="flex-1 h-px bg-slate-200" />
    </div>
  )
}

// ── TierBar ───────────────────────────────────────────────────────────────────
function TierBar({ tier1, tier2, tier3 }) {
  const total = tier1 + tier2 + tier3
  if (!total) return null
  const pct1 = (tier1 / total) * 100
  const pct2 = (tier2 / total) * 100
  const pct3 = (tier3 / total) * 100
  return (
    <div className="w-full">
      {/* Barra segmentada */}
      <div className="flex h-[6px] rounded-full overflow-hidden gap-[1px]">
        {pct1 > 0 && <div style={{ width: `${pct1}%`, background: '#86efac' }} />}
        {pct2 > 0 && <div style={{ width: `${pct2}%`, background: '#fde047' }} />}
        {pct3 > 0 && <div style={{ width: `${pct3}%`, background: '#fca5a5' }} />}
      </div>
      {/* Legendas */}
      <div className="flex gap-2 mt-1.5">
        {TIER_KEYS.map(k => {
          const cnt = k.includes('1') ? tier1 : k.includes('2') ? tier2 : tier3
          if (!cnt) return null
          const cfg = TIER_CFG[k]
          return (
            <span
              key={k}
              className="text-[10px] font-bold px-1.5 py-px rounded"
              style={{ background: cfg.bg, color: cfg.color }}
            >
              {cfg.label}: {cnt}
            </span>
          )
        })}
      </div>
    </div>
  )
}

// ── Cards de resumo do portfolio ──────────────────────────────────────────────
function ResumoCards({ snapshot }) {
  const stats = useMemo(() => agregaRows(snapshot), [snapshot])
  const nTipologias = useMemo(() => new Set(snapshot.map(r => r.vertical)).size, [snapshot])
  const nGestores   = useMemo(() => new Set(snapshot.map(r => r.gestor)).size,   [snapshot])
  const avgPct = stats.avgU12M * 100

  return (
    <div className="grid gap-4 mb-8" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>

      {/* Total */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.6px] mb-2">Portfolio</div>
        <div className="text-[28px] font-extrabold text-slate-900 leading-none mb-1">{stats.total}</div>
        <div className="text-[12px] text-slate-500">empreendimentos</div>
        <div className="flex gap-3 mt-2">
          <span className="text-[11px] text-slate-500">{nTipologias} tipologias</span>
          <span className="text-slate-300">·</span>
          <span className="text-[11px] text-slate-500">{nGestores} gestores</span>
        </div>
      </div>

      {/* Tiers */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.6px] mb-2">Distribuição · Tiers</div>
        <div className="flex gap-2 mb-3">
          {[
            { k: 'TIER 1 - Performance Superior', n: stats.tier1 },
            { k: 'TIER 2 - Dentro do Padrão',     n: stats.tier2 },
            { k: 'TIER 3 - Performance Crítica',  n: stats.tier3 },
          ].map(({ k, n }) => {
            const cfg = TIER_CFG[k]
            const pct = stats.total ? Math.round((n / stats.total) * 100) : 0
            return (
              <div
                key={k}
                className="flex-1 rounded-lg p-2 text-center"
                style={{ background: cfg.bg }}
              >
                <div className="text-[18px] font-extrabold leading-none" style={{ color: cfg.color }}>{n}</div>
                <div className="text-[9px] font-bold mt-0.5" style={{ color: cfg.color }}>{cfg.label} · {pct}%</div>
              </div>
            )
          })}
        </div>
        <TierBar tier1={stats.tier1} tier2={stats.tier2} tier3={stats.tier3} />
      </div>

      {/* Tendência */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.6px] mb-2">Distribuição · Tendência</div>
        <div className="flex gap-2">
          {[
            { k: 'MELHORA', n: stats.melhora },
            { k: 'ESTÁVEL', n: stats.estaveis },
            { k: 'PIORA',   n: stats.piora },
          ].map(({ k, n }) => {
            const cfg = TEND_CFG[k]
            const pct = stats.total ? Math.round((n / stats.total) * 100) : 0
            return (
              <div
                key={k}
                className="flex-1 rounded-lg p-2 text-center"
                style={{ background: cfg.bg }}
              >
                <div className="text-[18px] font-extrabold leading-none" style={{ color: cfg.color }}>
                  {cfg.icon} {n}
                </div>
                <div className="text-[9px] font-bold mt-0.5" style={{ color: cfg.color }}>
                  {cfg.label} · {pct}%
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Inadimplência média */}
      <div
        className="bg-white rounded-xl p-4 shadow-sm"
        style={{ border: `1px solid ${inadimplCor(avgPct)}44` }}
      >
        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.6px] mb-2">
          Inadimplência Média · U12M
        </div>
        <div
          className="text-[32px] font-extrabold leading-none mb-1"
          style={{ color: inadimplCor(avgPct) }}
        >
          {avgPct.toFixed(1)}%
        </div>
        <div className="text-[11px] text-slate-400">média ponderada do portfolio</div>
        <div
          className="mt-3 h-1.5 rounded-full overflow-hidden bg-slate-100"
        >
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${Math.min(avgPct * 4, 100)}%`,
              background: inadimplCor(avgPct),
            }}
          />
        </div>
      </div>

    </div>
  )
}

// ── Card de Tipologia ─────────────────────────────────────────────────────────
function TipologiaCard({ item, selecionada, onClick }) {
  const ativo = selecionada === item.vertical
  const pct = item.avgU12M * 100
  const cor = inadimplCor(pct)
  const tend = TEND_CFG[item.tendDominante] || TEND_CFG['ESTÁVEL']

  return (
    <button
      onClick={onClick}
      className={clsx(
        'text-left w-full rounded-xl p-4 shadow-sm border-2 cursor-pointer transition-all',
        ativo
          ? 'border-blue-500 bg-blue-50'
          : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow'
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <div className="text-[13px] font-bold text-slate-800 leading-tight">{item.vertical}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{item.total} empreendimentos</div>
        </div>
        <span
          className="text-[10px] font-bold px-2 py-1 rounded-lg shrink-0"
          style={{ background: tend.bg, color: tend.color }}
        >
          {tend.icon} {tend.label}
        </span>
      </div>

      {/* Inadimplência */}
      <div
        className="text-[22px] font-extrabold leading-none mb-3"
        style={{ color: cor }}
      >
        {pct.toFixed(1)}%
        <span className="text-[11px] font-normal text-slate-400 ml-1">U12M</span>
      </div>

      {/* TierBar */}
      <TierBar tier1={item.tier1} tier2={item.tier2} tier3={item.tier3} />

      {/* Indicador de seleção */}
      {ativo && (
        <div className="mt-3 text-[10px] font-bold text-blue-600 flex items-center gap-1">
          <span>✓</span> Selecionada · clique para desmarcar
        </div>
      )}
    </button>
  )
}

// ── Card de Gestor ────────────────────────────────────────────────────────────
function GestorCard({ item, selecionado, onClick }) {
  const ativo = selecionado === item.gestor
  const pct = item.avgU12M * 100
  const cor = inadimplCor(pct)
  const tend = TEND_CFG[item.tendDominante] || TEND_CFG['ESTÁVEL']

  return (
    <button
      onClick={onClick}
      className={clsx(
        'text-left w-full rounded-xl p-4 shadow-sm border-2 cursor-pointer transition-all',
        ativo
          ? 'border-blue-500 bg-blue-50'
          : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow'
      )}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="min-w-0">
          <div className="text-[13px] font-bold text-slate-800 truncate">{item.gestor}</div>
          <div className="text-[11px] text-slate-400">{item.total} empreendimento{item.total !== 1 ? 's' : ''}</div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-lg"
            style={{ background: tend.bg, color: tend.color }}
          >
            {tend.icon} {tend.label}
          </span>
          <div
            className="text-[16px] font-extrabold"
            style={{ color: cor }}
          >
            {pct.toFixed(1)}%
          </div>
        </div>
      </div>

      <TierBar tier1={item.tier1} tier2={item.tier2} tier3={item.tier3} />

      {ativo && (
        <div className="mt-2.5 text-[10px] font-bold text-blue-600 flex items-center gap-1">
          <span>✓</span> Selecionado · clique para desmarcar
        </div>
      )}
    </button>
  )
}

// ── Tabela de Empreendimentos ─────────────────────────────────────────────────
function EmpreendimentoList({ empreendimentos, tipologiaSel, gestorSel }) {
  const contexto = [
    tipologiaSel && `Tipologia: ${tipologiaSel}`,
    gestorSel    && `Gestor: ${gestorSel}`,
  ].filter(Boolean).join(' · ')

  return (
    <div>
      <SectionLabel
        label="Empreendimentos"
        sub={contexto || 'todos'}
      />
      <div className="text-[11px] text-slate-400 mb-3">
        {empreendimentos.length} empreendimento{empreendimentos.length !== 1 ? 's' : ''} · ordenados por criticidade
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-bold text-slate-500 text-[10px] uppercase tracking-[0.5px]">
                  Empreendimento
                </th>
                <th className="text-left px-3 py-3 font-bold text-slate-500 text-[10px] uppercase tracking-[0.5px] whitespace-nowrap">
                  Tipologia
                </th>
                <th className="text-left px-3 py-3 font-bold text-slate-500 text-[10px] uppercase tracking-[0.5px]">
                  Gestor
                </th>
                <th className="text-center px-3 py-3 font-bold text-slate-500 text-[10px] uppercase tracking-[0.5px]">
                  Tier
                </th>
                <th className="text-center px-3 py-3 font-bold text-slate-500 text-[10px] uppercase tracking-[0.5px]">
                  Tendência
                </th>
                <th className="text-right px-3 py-3 font-bold text-slate-500 text-[10px] uppercase tracking-[0.5px]">
                  U12M
                </th>
                <th className="text-right px-3 py-3 font-bold text-slate-500 text-[10px] uppercase tracking-[0.5px]">
                  U6M
                </th>
                <th className="text-right px-4 py-3 font-bold text-slate-500 text-[10px] uppercase tracking-[0.5px]">
                  Histórico
                </th>
              </tr>
            </thead>
            <tbody>
              {empreendimentos.map((r, i) => {
                const tierCfg = TIER_CFG[r.tier_vertical_mensal]
                const tendCfg = TEND_CFG[r.tendencia_mensal]
                const u12m = (r.media_u12m_mensal_pct_pond || 0) * 100
                const u6m  = (r.media_u6m_mensal_pct_pond  || 0) * 100
                const hist = (r.media_hist_empreendimento_pond  || 0) * 100
                const isWorst = r.tier_vertical_mensal === 'TIER 3 - Performance Crítica' && r.tendencia_mensal === 'PIORA'

                return (
                  <tr
                    key={`${r.nome_empreendimento}-${i}`}
                    className={clsx(
                      'border-b border-slate-100 transition-colors hover:bg-slate-50',
                      isWorst && 'bg-red-50/40'
                    )}
                  >
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      {r.nome_empreendimento}
                    </td>
                    <td className="px-3 py-3 text-slate-500 whitespace-nowrap">
                      {r.vertical}
                    </td>
                    <td className="px-3 py-3 text-slate-500 whitespace-nowrap">
                      {r.gestor}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {tierCfg && (
                        <span
                          className="inline-block px-2 py-0.5 rounded text-[10px] font-bold"
                          style={{ background: tierCfg.bg, color: tierCfg.color }}
                        >
                          {tierCfg.label}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {tendCfg && (
                        <span
                          className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-bold"
                          style={{ background: tendCfg.bg, color: tendCfg.color }}
                        >
                          {tendCfg.icon} {tendCfg.label}
                        </span>
                      )}
                    </td>
                    <td
                      className="px-3 py-3 text-right font-bold tabular-nums"
                      style={{ color: inadimplCor(u12m) }}
                    >
                      {u12m.toFixed(1)}%
                    </td>
                    <td className="px-3 py-3 text-right text-slate-600 tabular-nums">
                      {u6m.toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-right text-slate-500 tabular-nums">
                      {hist.toFixed(1)}%
                    </td>
                  </tr>
                )
              })}

              {empreendimentos.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400 text-[13px]">
                    Nenhum empreendimento encontrado para os filtros selecionados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ── VisaoGeral ────────────────────────────────────────────────────────────────
export function VisaoGeral({ data }) {
  const { dadosEstruturais, loadingEstruturais, metricas } = data

  const [tipologiaSel, setTipologiaSel] = useState(null)
  const [gestorSel,    setGestorSel]    = useState(null)

  // Snapshot: último período disponível
  const snapshot = useMemo(() => {
    if (!dadosEstruturais.length) return []
    const competencias = [...new Set(dadosEstruturais.map(r => r.competencia))].sort()
    const latest = competencias[competencias.length - 1]
    return dadosEstruturais.filter(r => r.competencia === latest)
  }, [dadosEstruturais])

  const ultimaCompetencia = useMemo(() => {
    if (!dadosEstruturais.length) return null
    const competencias = [...new Set(dadosEstruturais.map(r => r.competencia))].sort()
    return competencias[competencias.length - 1]
  }, [dadosEstruturais])

  // Agrega por tipologia
  const porTipologia = useMemo(() => {
    const map = {}
    snapshot.forEach(r => {
      if (!map[r.vertical]) map[r.vertical] = []
      map[r.vertical].push(r)
    })
    return Object.entries(map)
      .map(([vertical, rows]) => ({ vertical, ...agregaRows(rows) }))
      .sort((a, b) => b.avgU12M - a.avgU12M)
  }, [snapshot])

  // Agrega por gestor (filtrado por tipologia selecionada)
  const porGestor = useMemo(() => {
    const base = tipologiaSel
      ? snapshot.filter(r => r.vertical === tipologiaSel)
      : snapshot
    const map = {}
    base.forEach(r => {
      if (!map[r.gestor]) map[r.gestor] = []
      map[r.gestor].push(r)
    })
    return Object.entries(map)
      .map(([gestor, rows]) => ({ gestor, ...agregaRows(rows) }))
      .sort((a, b) => b.avgU12M - a.avgU12M)
  }, [snapshot, tipologiaSel])

  // Lista de empreendimentos (cascata: tipologia + gestor)
  const empreendimentos = useMemo(() => {
    let base = snapshot
    if (tipologiaSel) base = base.filter(r => r.vertical === tipologiaSel)
    if (gestorSel)    base = base.filter(r => r.gestor === gestorSel)
    return [...base].sort((a, b) => {
      const sa = (TIER_SCORE[a.tier_vertical_mensal] || 0) * 10 + (TEND_SCORE[a.tendencia_mensal] || 0)
      const sb = (TIER_SCORE[b.tier_vertical_mensal] || 0) * 10 + (TEND_SCORE[b.tendencia_mensal] || 0)
      return sb - sa
    })
  }, [snapshot, tipologiaSel, gestorSel])

  const handleSelectTipologia = (vert) => {
    setTipologiaSel(prev => prev === vert ? null : vert)
    setGestorSel(null)
  }
  const handleSelectGestor = (gestor) => {
    setGestorSel(prev => prev === gestor ? null : gestor)
  }

  if (loadingEstruturais || !dadosEstruturais.length) {
    return <LoadingSpinner />
  }

  return (
    <div className="px-8 py-9">
      <div className="max-w-[1600px] mx-auto">

        {/* Header */}
        <header className="mb-7">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-[22px] font-bold text-slate-900 m-0 mb-1 tracking-tight">
                Visão Geral do Portfolio
              </h1>
              <p className="text-slate-500 text-[13px] m-0">
                Tipologia · Gestor · Empreendimento
              </p>
            </div>
            {ultimaCompetencia && (
              <div className="px-4 py-2 bg-slate-100 rounded-lg border border-slate-200 text-right shrink-0">
                <div className="text-slate-400 text-[9px] font-bold uppercase tracking-[0.6px]">
                  Fechamento
                </div>
                <div className="text-slate-900 text-lg font-extrabold tracking-tight">
                  {formatarData(ultimaCompetencia)}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Cards de resumo */}
        <ResumoCards snapshot={snapshot} />

        {/* Por Tipologia */}
        <div className="mb-8">
          <SectionLabel
            label="Por Tipologia"
            sub={tipologiaSel ? `· ${tipologiaSel} selecionada` : '· clique para filtrar'}
          />
          <div
            className="grid gap-4"
            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}
          >
            {porTipologia.map(item => (
              <TipologiaCard
                key={item.vertical}
                item={item}
                selecionada={tipologiaSel}
                onClick={() => handleSelectTipologia(item.vertical)}
              />
            ))}
          </div>
        </div>

        {/* Por Gestor */}
        <div className="mb-8">
          <SectionLabel
            label="Por Gestor"
            sub={
              tipologiaSel
                ? `· dentro de ${tipologiaSel}${gestorSel ? ` · ${gestorSel} selecionado` : ' · clique para filtrar'}`
                : gestorSel
                  ? `· ${gestorSel} selecionado`
                  : '· clique para filtrar'
            }
          />
          <div
            className="grid gap-4"
            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}
          >
            {porGestor.map(item => (
              <GestorCard
                key={item.gestor}
                item={item}
                selecionado={gestorSel}
                onClick={() => handleSelectGestor(item.gestor)}
              />
            ))}
          </div>
        </div>

        {/* Lista de empreendimentos */}
        <EmpreendimentoList
          empreendimentos={empreendimentos}
          tipologiaSel={tipologiaSel}
          gestorSel={gestorSel}
        />

      </div>
    </div>
  )
}
