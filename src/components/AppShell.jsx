// src/components/AppShell.jsx
import { useState, useMemo, useEffect } from 'react'
import { clsx } from 'clsx'
import { SideNav } from './SideNav'
import { Dashboard } from './Dashboard'
import { DashboardV2 } from './DashboardV2'
import { AnaliseDesempenho } from './AnaliseDesempenho'
import { FilterBar } from './FilterBar'
import { RankingCards } from './RankingCards'
import { LoadingSpinner, ErrorMessage } from './LoadingSpinner'
import { formatarData } from '../utils/dataUtils'

// ── Configurações de Tier e Tendência (mesmas do RankingCards) ────────────────
const TIER_OPTS = [
  { key: 'TIER 1 - Performance Superior', label: 'TIER 1', sub: 'Performance Superior', bg: '#dcfce7', color: '#166534', border: '#bbf7d0' },
  { key: 'TIER 2 - Dentro do Padrão',     label: 'TIER 2', sub: 'Dentro do Padrão',     bg: '#fef9c3', color: '#854d0e', border: '#fde68a' },
  { key: 'TIER 3 - Performance Crítica',  label: 'TIER 3', sub: 'Performance Crítica',  bg: '#fee2e2', color: '#991b1b', border: '#fecaca' },
]
const TEND_OPTS = [
  { key: 'MELHORA', label: 'Melhora', icon: '↓', bg: '#dcfce7', color: '#166534', border: '#bbf7d0' },
  { key: 'ESTÁVEL', label: 'Estável', icon: '→', bg: '#fef9c3', color: '#854d0e', border: '#fde68a' },
  { key: 'PIORA',   label: 'Piora',   icon: '↑', bg: '#fee2e2', color: '#991b1b', border: '#fecaca' },
]

// ── FilterPill ─────────────────────────────────────────────────────────────────
function FilterPill({ cfg, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-0.5 px-[11px] py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all leading-[1.4] border"
      style={{
        borderColor: active ? cfg.border : '#e2e8f0',
        background: active ? cfg.bg : 'transparent',
        color: active ? cfg.color : '#94a3b8',
      }}
    >
      {cfg.icon && <span>{cfg.icon}</span>}
      <span>{cfg.label}</span>
      {active && <span className="text-[9px] opacity-70 ml-px">✕</span>}
    </button>
  )
}

// ── TierTendFilter ─────────────────────────────────────────────────────────────
function TierTendFilter({ tierSel, tendSel, onToggleTier, onToggleTend, onClear }) {
  const temFiltro = tierSel.length > 0 || tendSel.length > 0

  return (
    <div
      className="bg-white border border-slate-200 rounded-xl px-4 py-3 mb-4 flex items-center gap-3 flex-wrap shadow-sm"
      style={{ borderLeftWidth: '3px', borderLeftColor: temFiltro ? '#7c3aed' : '#e2e8f0' }}
    >
      {/* Tier */}
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] font-bold text-blue-600 uppercase tracking-[0.5px] shrink-0">
          Tier
        </span>
        {TIER_OPTS.map(cfg => (
          <FilterPill
            key={cfg.key}
            cfg={cfg}
            active={tierSel.includes(cfg.key)}
            onClick={() => onToggleTier(cfg.key)}
          />
        ))}
      </div>

      {/* Separador */}
      <div className="w-px h-[22px] bg-slate-200 shrink-0" />

      {/* Tendência */}
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] font-bold text-blue-600 uppercase tracking-[0.5px] shrink-0">
          Tendência
        </span>
        {TEND_OPTS.map(cfg => (
          <FilterPill
            key={cfg.key}
            cfg={cfg}
            active={tendSel.includes(cfg.key)}
            onClick={() => onToggleTend(cfg.key)}
          />
        ))}
      </div>

      {/* Limpar */}
      {temFiltro && (
        <button
          onClick={onClear}
          className="ml-auto px-3 py-1 rounded-lg text-[11px] font-semibold border border-slate-200 bg-transparent text-slate-700 cursor-pointer hover:bg-slate-50 transition-colors"
        >
          Limpar
        </button>
      )}
    </div>
  )
}

// ── RankingScreen ─────────────────────────────────────────────────────────────
function RankingScreen({ data }) {
  const {
    dadosEstruturais,
    loadingEstruturais,
    metricas,
    filtros,
    filtrosDisponiveis,
    handlers,
  } = data

  const [tierSel, setTierSel] = useState([])
  const [tendSel, setTendSel] = useState([])

  const toggleTier = (key) => setTierSel(prev =>
    prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
  )
  const toggleTend = (key) => setTendSel(prev =>
    prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
  )
  const clearLocal = () => { setTierSel([]); setTendSel([]) }

  // Atalho de teclado (ESC) para limpar filtros locais (Tier/Tendência)
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Verifica se a tecla é ESC e se o foco não está em um input de texto
      if (e.key === 'Escape' && document.activeElement.tagName !== 'INPUT') {
        clearLocal()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const dadosFiltrados = useMemo(() => {
    let d = dadosEstruturais
    if (tierSel.length) d = d.filter(r => tierSel.includes(r.tier_vertical))
    if (tendSel.length) d = d.filter(r => tendSel.includes(r.tendencia))
    return d
  }, [dadosEstruturais, tierSel, tendSel])

  return (
    <div className="px-8 py-9">
      <div className="max-w-[1600px] mx-auto">
      {/* Cabeçalho */}
      <header className="mb-7">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-[22px] font-bold text-slate-900 m-0 mb-1 tracking-tight">
              Ranking Inadimplência
            </h1>
            <p className="text-slate-500 text-[13px] m-0">
              Performance por empreendimento · Tiers · Z-score · Tendências
            </p>
          </div>
          {metricas?.competenciaUltimo && (
            <div className="px-4 py-2 bg-slate-100 rounded-lg border border-slate-200 text-right shrink-0">
              <div className="text-slate-400 text-[9px] font-bold uppercase tracking-[0.6px]">
                Fechamento · {metricas.nMeses} {metricas.nMeses === 1 ? 'mês' : 'meses'}
              </div>
              <div className="text-slate-900 text-lg font-extrabold tracking-tight">
                {formatarData(metricas.competenciaUltimo)}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Filtros de dimensão (globais) */}
      <FilterBar
        filtros={filtros}
        filtrosDisponiveis={filtrosDisponiveis}
        handlers={handlers}
        hidePeriod
      />

      {/* Filtros específicos: Tier + Tendência */}
      <TierTendFilter
        tierSel={tierSel}
        tendSel={tendSel}
        onToggleTier={toggleTier}
        onToggleTend={toggleTend}
        onClear={clearLocal}
      />

      <RankingCards dados={dadosFiltrados} />

      <AnaliseDesempenho
        dados={dadosFiltrados}
        loading={loadingEstruturais}
      />
      </div>
    </div>
  )
}

// ── AppShell ──────────────────────────────────────────────────────────────────
export function AppShell({ tela, onNavChange, data }) {
  const { loading, error } = data

  // Atalho de teclado (ESC) para limpar filtros globais (Dimensões/Período)
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Verifica se a tecla é ESC e se o foco não está em um input de texto
      if (e.key === 'Escape' && document.activeElement.tagName !== 'INPUT') {
        data.handlers.limparFiltros()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [data.handlers])

  return (
    <div className="flex flex-row w-full h-screen overflow-hidden bg-slate-50">
      <SideNav tela={tela} onNav={onNavChange} />

      {/* overflow-y: scroll garante que a scrollbar sempre reserve espaço,
          impedindo que a largura mude ao trocar de aba ou aplicar filtros */}
      <main className="flex-1 bg-gradient-to-br from-slate-50 to-slate-100 overflow-y-scroll min-w-0">
        {loading ? (
          <LoadingSpinner />
        ) : error ? (
          <ErrorMessage message={error} />
        ) : tela === 'dashboard' ? (
          <Dashboard data={data} />
        ) : tela === 'dashboard_v2' ? (
          <DashboardV2 data={data} />
        ) : (
          <RankingScreen data={data} />
        )}
      </main>
    </div>
  )
}
