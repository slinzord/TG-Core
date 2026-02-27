import { useMemo } from 'react'
import { clsx } from 'clsx'
import { formatarData, formatarPercentual } from '../utils/dataUtils'

function fmtMoney(v) {
  if (v == null) return '-'
  if (v >= 1_000_000_000) return `R$ ${(v / 1_000_000_000).toFixed(1)}B`
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(0)}K`
  return 'R$ ' + new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(v)
}

function fmtDelta(v) {
  if (v == null || Number.isNaN(v)) return '--'
  const abs = Math.abs(v).toFixed(2)
  return `${v >= 0 ? '+' : '-'}${abs}%`
}

function StatCard({ titulo, valor, subtitulo, cor = '#1e40af' }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm">
      <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.5px] m-0 mb-1">{titulo}</p>
      <div className="text-[24px] font-extrabold leading-none" style={{ color: cor }}>{valor}</div>
      {subtitulo && <p className="text-[10px] text-slate-400 m-0 mt-1">{subtitulo}</p>}
    </div>
  )
}

function FactorList({ titulo, rows, selected, onToggle }) {
  const max = Math.max(...rows.map(r => r.valor || 0), 1)
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm">
      <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.5px] m-0 mb-2">{titulo}</p>
      <div className="space-y-2">
        {rows.slice(0, 6).map((r) => {
          const active = selected.includes(r.nome)
          const w = Math.max(6, (r.valor / max) * 100)
          return (
            <button
              key={r.nome}
              data-value={r.nome}
              onClick={onToggle}
              className={clsx(
                'w-full text-left rounded-lg border px-2.5 py-2',
                active ? 'bg-blue-50 border-blue-400' : 'bg-white border-slate-200 hover:bg-slate-50'
              )}
            >
              <div className="flex justify-between items-center gap-2 mb-1">
                <span className="text-[12px] font-semibold text-slate-700">{r.nome}</span>
                <span className="text-[11px] font-bold text-slate-700">{formatarPercentual(r.pct)}</span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded overflow-hidden">
                <div className="h-full bg-blue-500 rounded" style={{ width: `${w}%` }} />
              </div>
              <div className="mt-1 text-[10px] text-slate-500">{fmtMoney(r.valor)}</div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function InadimplenciaAcumuladaPanel({ dadosPorMes, dadosFiltrados, filtros, handlers }) {
  const hist = (dadosPorMes || []).filter(m => m.tipo_registro === 'historico')
  if (!hist.length) return null

  const ultimo = hist[hist.length - 1]
  const penult = hist.length > 1 ? hist[hist.length - 2] : null
  const refYoY = hist.length > 12 ? hist[hist.length - 13] : null

  const deltaPctMoM = penult ? (ultimo.pct_inadimplencia_acumulada - penult.pct_inadimplencia_acumulada) : null
  const deltaPctYoY = refYoY ? (ultimo.pct_inadimplencia_acumulada - refYoY.pct_inadimplencia_acumulada) : null

  const latestComp = ultimo.competencia
  const snapRowsRaw = (dadosFiltrados || []).filter(r => r.competencia === latestComp)
  const snapRows = Object.values(
    snapRowsRaw.reduce((acc, r) => {
      const key = String(r.project_id ?? r.nome_empreendimento ?? '')
      const atual = acc[key]
      // Mantem apenas uma linha por projeto na competencia para evitar duplicidade.
      if (!atual || (r.vencimento_acumulado || 0) > (atual.vencimento_acumulado || 0)) acc[key] = r
      return acc
    }, {})
  )

  const buildGroup = (key) => {
    const acc = {}
    snapRows.forEach(r => {
      const nome = r[key] || `Sem ${key}`
      if (!acc[nome]) acc[nome] = { nome, valor: 0, base: 0 }
      acc[nome].valor += r.inadimplencia_acumulada || 0
      acc[nome].base += r.vencimento_acumulado || 0
    })
    return Object.values(acc)
      .map(x => ({ ...x, pct: x.base > 0 ? (x.valor / x.base) * 100 : 0 }))
      .sort((a, b) => b.valor - a.valor)
  }

  const porTipologia = buildGroup('tipologia')
  const porGestor = buildGroup('gestor')
  const serie12 = hist.slice(-12)
  const serieAnoFim = useMemo(() => {
    const map = {}
    hist.forEach((m) => {
      const ano = (m.competencia || '').slice(0, 4)
      if (!ano) return
      if (!map[ano] || (m.competencia > map[ano].competencia)) map[ano] = m
    })
    return Object.entries(map)
      .map(([ano, m]) => {
        const carteiraFutura = Math.max((m.vencimento_acumulado || 0) - (m.recebido_total_acumulado || 0), 0)
        const inadimplAcum = m.inadimplencia_acumulada || 0
        return { ano, competencia: m.competencia, carteiraFutura, inadimplAcum }
      })
      .sort((a, b) => Number(a.ano) - Number(b.ano))
  }, [hist])

  const fimAtual = serieAnoFim[serieAnoFim.length - 1] || null
  const fimAnterior = serieAnoFim.length > 1 ? serieAnoFim[serieAnoFim.length - 2] : null
  const fimBase = serieAnoFim[0] || null
  const yoyCarteira = fimAnterior && fimAnterior.carteiraFutura > 0
    ? ((fimAtual.carteiraFutura - fimAnterior.carteiraFutura) / fimAnterior.carteiraFutura) * 100
    : null
  const anosDif = fimAtual && fimBase ? Math.max(1, Number(fimAtual.ano) - Number(fimBase.ano)) : null
  const cagrCarteira = fimBase && fimBase.carteiraFutura > 0 && anosDif
    ? ((Math.pow((fimAtual.carteiraFutura / fimBase.carteiraFutura), 1 / anosDif) - 1) * 100)
    : null
  const indiceQualidade = fimAtual && fimAtual.carteiraFutura > 0
    ? (fimAtual.inadimplAcum / fimAtual.carteiraFutura) * 100
    : null

  const onTipologia = (e) => handlers.toggleTipologia(e.currentTarget.dataset.value, e.ctrlKey || e.metaKey)
  const onGestor = (e) => handlers.toggleGestor(e.currentTarget.dataset.value, e.ctrlKey || e.metaKey)

  return (
    <div className="mb-5">
      <div className="flex items-center gap-2.5 mb-3">
        <span className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.8px] whitespace-nowrap">
          Inadimplencia Acumulada
        </span>
        <div className="flex-1 h-px bg-slate-200" />
      </div>

      <div className="grid gap-3 mb-3" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <StatCard titulo="Taxa Acumulada" valor={formatarPercentual(ultimo.pct_inadimplencia_acumulada)} subtitulo={formatarData(ultimo.competencia)} cor="#dc2626" />
        <StatCard titulo="Valor Acumulado" valor={fmtMoney(ultimo.inadimplencia_acumulada)} subtitulo={`Base: ${fmtMoney(ultimo.vencimento_acumulado)}`} cor="#0f172a" />
        <StatCard titulo="Delta MoM (p.p.)" valor={fmtDelta(deltaPctMoM)} subtitulo={penult ? `${formatarData(penult.competencia)} -> ${formatarData(ultimo.competencia)}` : 'Sem base'} cor={deltaPctMoM != null && deltaPctMoM <= 0 ? '#16a34a' : '#dc2626'} />
        <StatCard titulo="Delta YoY (p.p.)" valor={fmtDelta(deltaPctYoY)} subtitulo={refYoY ? `${formatarData(refYoY.competencia)} vs ${formatarData(ultimo.competencia)}` : 'Sem base'} cor={deltaPctYoY != null && deltaPctYoY <= 0 ? '#16a34a' : '#dc2626'} />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm mb-3">
        <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.5px] m-0 mb-2">Crescimento da Carteira a Receber Futura</p>
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <StatCard
            titulo="Carteira futura (fim ano)"
            valor={fimAtual ? fmtMoney(fimAtual.carteiraFutura) : '-'}
            subtitulo={fimAtual ? `Ano ${fimAtual.ano}` : 'Sem base'}
            cor="#1e40af"
          />
          <StatCard
            titulo="Crescimento YoY"
            valor={fmtDelta(yoyCarteira)}
            subtitulo={fimAtual && fimAnterior ? `${fimAnterior.ano} -> ${fimAtual.ano}` : 'Sem base'}
            cor={yoyCarteira != null && yoyCarteira >= 0 ? '#1e40af' : '#dc2626'}
          />
          <StatCard
            titulo="Indice de qualidade"
            valor={indiceQualidade != null ? formatarPercentual(indiceQualidade) : '-'}
            subtitulo={cagrCarteira != null ? `CAGR: ${fmtDelta(cagrCarteira)}` : 'CAGR: --'}
            cor={indiceQualidade != null && indiceQualidade <= 20 ? '#16a34a' : '#dc2626'}
          />
        </div>
      </div>

      <div className="grid gap-3 mb-3" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)' }}>
        <FactorList titulo="Tipologia (filtro por clique)" rows={porTipologia} selected={filtros.tipologias || []} onToggle={onTipologia} />
        <FactorList titulo="Gestor (filtro por clique)" rows={porGestor} selected={filtros.gestores || []} onToggle={onGestor} />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm">
        <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.5px] m-0 mb-2">Evolucao U12M (foto mensal)</p>
        <div className="grid grid-cols-12 gap-1.5">
          {serie12.map((m) => {
            const h = Math.min(100, Math.max(4, m.pct_inadimplencia_acumulada * 2.2))
            return (
              <div key={m.competencia} className="flex flex-col items-center justify-end gap-1 h-20">
                <div className="w-full bg-rose-500/85 rounded-t" style={{ height: `${h}%` }} title={`${formatarData(m.competencia)} · ${formatarPercentual(m.pct_inadimplencia_acumulada)}`} />
                <span className="text-[9px] text-slate-400">{formatarData(m.competencia)}</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
