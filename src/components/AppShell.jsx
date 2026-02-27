// src/components/AppShell.jsx
import { useState, useMemo, useEffect } from 'react'
import { clsx } from 'clsx'
import { SideNav } from './SideNav'
import { Dashboard } from './Dashboard'
import { DashboardBackup } from './DashboardBackup'
import { DashboardV2 } from './DashboardV2'
import { DashboardV4 } from './DashboardV4'
import { DashboardV5 } from './DashboardV5'
import { AnaliseDesempenho } from './AnaliseDesempenho'
import { VisaoGeral } from './VisaoGeral'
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

function DiagnosticoFatores({ dados, filtros, handlers }) {
  const fmtPct = (v) => (v == null || Number.isNaN(v)) ? '-' : `${(v * 100).toFixed(2)}%`

  const latestSnap = useMemo(() => {
    if (!dados?.length) return []
    const comp = [...new Set(dados.map(r => r.competencia))].sort().at(-1)
    return dados.filter(r => r.competencia === comp)
  }, [dados])

  const porVertical = useMemo(() => {
    const acc = {}
    latestSnap.forEach(r => {
      const nome = r.vertical || 'Sem vertical'
      if (!acc[nome]) acc[nome] = { nome, sum: 0, n: 0 }
      acc[nome].sum += r.media_u12m_empreendimento_pond || 0
      acc[nome].n += 1
    })
    return Object.values(acc)
      .map(d => ({ ...d, metric: d.n > 0 ? d.sum / d.n : 0 }))
      .sort((a, b) => b.metric - a.metric)
  }, [latestSnap])

  const porGestor = useMemo(() => {
    const acc = {}
    latestSnap.forEach(r => {
      const nome = r.gestor || 'Sem gestor'
      if (!acc[nome]) acc[nome] = { nome, sum: 0, n: 0 }
      acc[nome].sum += r.media_u12m_empreendimento_pond || 0
      acc[nome].n += 1
    })
    return Object.values(acc)
      .map(d => ({ ...d, metric: d.n > 0 ? d.sum / d.n : 0 }))
      .sort((a, b) => b.metric - a.metric)
  }, [latestSnap])

  const maxVertical = Math.max(...porVertical.map(x => x.metric), 0.0001)
  const maxGestor = Math.max(...porGestor.map(x => x.metric), 0.0001)

  const toggleVertical = (e) => {
    const value = e.currentTarget.dataset.value
    handlers.toggleTipologia(value, e.ctrlKey || e.metaKey)
  }
  const toggleGestor = (e) => {
    const value = e.currentTarget.dataset.value
    handlers.toggleGestor(value, e.ctrlKey || e.metaKey)
  }

  const ListCard = ({ titulo, rows, selected, maxMetric, onClick }) => (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <p className="text-slate-500 text-[11px] font-bold uppercase tracking-[0.6px] m-0">{titulo}</p>
        <span className="text-[10px] text-slate-400">U12M</span>
      </div>
      <div className="space-y-2">
        {rows.slice(0, 7).map((item) => {
          const active = selected.includes(item.nome)
          const width = Math.max(6, (item.metric / maxMetric) * 100)
          return (
            <button
              key={item.nome}
              data-value={item.nome}
              onClick={onClick}
              className={clsx(
                'w-full text-left rounded-lg border px-2.5 py-2 transition-colors',
                active ? 'border-blue-400 bg-blue-50' : 'border-slate-200 bg-white hover:bg-slate-50'
              )}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[12px] font-semibold text-slate-700">{item.nome}</span>
                <span className="text-[11px] font-bold text-slate-600">{fmtPct(item.metric)}</span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: `${width}%` }} />
              </div>
              <div className="mt-1 text-[10px] text-slate-500">{item.n} empreendimento{item.n > 1 ? 's' : ''}</div>
            </button>
          )
        })}
      </div>
    </div>
  )

  return (
    <div className="mb-4">
      <div className="flex items-center gap-2.5 mb-3">
        <span className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.8px] whitespace-nowrap">
          Diagnostico por fatores
        </span>
        <div className="flex-1 h-px bg-slate-200" />
      </div>
      <div className="grid gap-4" style={{ gridTemplateColumns: 'minmax(0, 1.25fr) minmax(0, 1fr)' }}>
        <ListCard
          titulo="Tipologia / Vertical"
          rows={porVertical}
          selected={filtros.tipologias}
          maxMetric={maxVertical}
          onClick={toggleVertical}
        />
        <ListCard
          titulo="Gestor"
          rows={porGestor}
          selected={filtros.gestores}
          maxMetric={maxGestor}
          onClick={toggleGestor}
        />
      </div>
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
      <DiagnosticoFatores dados={dadosFiltrados} filtros={filtros} handlers={handlers} />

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
        ) : tela === 'dashboard_backup' ? (
          <DashboardBackup data={data} />
        ) : tela === 'visao_geral' ? (
          <VisaoGeral data={data} />
        ) : tela === 'dashboard_v2' ? (
          <DashboardV2 data={data} />
        ) : tela === 'dashboard_v4' ? (
          <DashboardV4 data={data} />
        ) : tela === 'dashboard_v5' ? (
          <DashboardV5 data={data} />
        ) : (
          <RankingScreen data={data} />
        )}
      </main>
    </div>
  )
}
