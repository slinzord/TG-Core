// src/components/MetricCards.jsx
import { useState } from 'react'
import { clsx } from 'clsx'
import { formatarPercentual } from '../utils/dataUtils'

function TooltipIcon({ text, cor }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative inline-flex items-center shrink-0">
      <span
        aria-label={text}
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full text-white text-[8px] font-extrabold cursor-help select-none shrink-0 opacity-70"
        style={{ background: cor || '#94a3b8' }}
      >i</span>
      {show && (
        <div className="absolute bottom-[calc(100%+5px)] left-1/2 -translate-x-1/2 bg-slate-800 text-white px-2.5 py-[5px] rounded-md text-[10px] font-semibold whitespace-nowrap z-[9999] pointer-events-none shadow-lg">
          {text}
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-800" />
        </div>
      )}
    </div>
  )
}

function TogglePill({ modo, onChange, opcoes }) {
  const items = opcoes || [['media', 'MÉDIA'], ['soma', 'SOMA']]
  return (
    <div className="inline-flex rounded overflow-hidden border border-slate-700 cursor-pointer select-none shrink-0">
      {items.map(([val, label]) => (
        <span
          key={val}
          onClick={e => { e.stopPropagation(); onChange(val) }}
          className={clsx(
            'px-[5px] py-0.5 text-[8px] font-bold tracking-[0.3px]',
            modo === val ? 'bg-slate-700 text-white' : 'bg-transparent text-slate-700'
          )}
        >
          {label}
        </span>
      ))}
    </div>
  )
}

function fmtR(v, abrev = false) {
  if (v == null) return '—'
  if (abrev) {
    if (v >= 1_000_000_000) return `R$ ${(v / 1_000_000_000).toFixed(1)}B`
    if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
    if (v >= 1_000)     return `R$ ${(v / 1_000).toFixed(0)}K`
  }
  return 'R$ ' + new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(v)
}

function LinhaAno({ ano, media, total, modo, projetado, tipo, valorAbs }) {
  const showTotal = modo === 'soma' && tipo === 'moeda'
  const valor = showTotal ? total : media
  if (valor == null) return null
  return (
    <div className="flex justify-between items-center py-1 border-b border-slate-100 gap-2">
      <span
        className={clsx('text-[11px] whitespace-nowrap', projetado ? 'font-bold text-amber-700' : 'font-semibold text-slate-600')}
      >
        {ano}{projetado ? ' ◷' : ''}
      </span>
      <span
        className={clsx('text-[11px] font-bold whitespace-nowrap', projetado ? 'text-amber-700' : 'text-slate-600')}
      >
        {tipo === 'pct' ? formatarPercentual(valor) : fmtR(valor, true)}
        {!showTotal && tipo === 'moeda' && <span className="text-slate-400 font-normal ml-0.5">/mês</span>}
        {tipo === 'pct' && valorAbs != null && (
          <span className="text-slate-400 font-normal ml-1">/ {fmtR(valorAbs, true)}</span>
        )}
      </span>
    </div>
  )
}

function fmtDelta(v) {
  if (v == null || Number.isNaN(v)) return '--'
  const abs = Math.abs(v).toFixed(1)
  return `${v >= 0 ? '+' : '-'}${abs}%`
}

function DeltaBadge({ label, valor, invert = false }) {
  const isPos = (valor ?? 0) >= 0
  const upGood = invert ? !isPos : isPos
  const txt = valor == null
    ? 'text-slate-400'
    : upGood ? 'text-emerald-600' : 'text-rose-600'
  const bg = valor == null
    ? 'bg-slate-100'
    : upGood ? 'bg-emerald-50' : 'bg-rose-50'

  return (
    <span className={clsx('inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold', txt, bg)}>
      {label}: {fmtDelta(valor)}
    </span>
  )
}

export function MetricCards({ metricas, compact = false, modoVis = 'acum' }) {
  if (!metricas) return null

  const [modoCards, setModoCards] = useState('media')

  const acum = modoVis === 'acum'

  const anos = Object.entries(metricas.porAno)
    .filter(([ano, d]) => Number(ano) <= 2027 && (acum || !d.projetado))
    .sort(([a], [b]) => Number(a) - Number(b))

  const corEfic = metricas.eficienciaMediaHistorica >= 85
    ? '#10b981'
    : metricas.eficienciaMediaHistorica >= 70 ? '#f59e0b' : '#ef4444'

  const inadimVal = acum ? metricas.inadimplenciaAcumulada : metricas.inadimplenciaMes
  const inadimCor = inadimVal > 10 ? '#ef4444' : inadimVal > 5 ? '#f59e0b' : '#10b981'

  const cards = [
    {
      titulo:            acum ? 'Vencido Acumulado' : 'Vencido Mensal',
      valorHero:         fmtR(acum ? metricas.totalVencido : metricas.totalVencidoMensal, true),
      deltaMoM:          acum ? metricas.deltaVencido    : metricas.deltaVencidoMensal,
      deltaYoY:          acum ? metricas.yoyVencido      : metricas.yoyVencidoMensal,
      tooltipHero:       acum ? 'Clientes Ativos + Quitados' : 'Total vencido no mês',
      valorSecundario:   acum ? fmtR(metricas.totalBoletadoFuturo, true) : null,
      tooltipSecundario: 'A Boletar — meses futuros',
      labelSecundario:   'A BOLETAR FUTURO',
      cor:               '#1A6EE8',
      bordaCor:          '#1A6EE8',
      anosCampo:         acum ? 'mediaBoletado' : 'mediaVencido',
      totalCampo:        acum ? 'totalBoletado' : 'totalVencido',
      labelAno:          acum ? 'Média boletado/mês por ano' : 'Média vencido/mês por ano',
      labelAnoSoma:      acum ? 'Total boletado por ano'     : 'Total vencido por ano',
      tipoAno:           'moeda',
      Icon: () => (
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="4" width="18" height="17" rx="2" stroke="#1A6EE8" strokeWidth="2"/>
          <path d="M8 2v4M16 2v4M3 10h18" stroke="#1A6EE8" strokeWidth="2" strokeLinecap="round"/>
          <path d="M8 14h4M8 17h6" stroke="#1A6EE8" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
      ),
    },
    {
      titulo:            acum ? 'Recebido Acumulado' : 'Recebido Mensal',
      valorHero:         fmtR(acum ? metricas.totalRecebido : metricas.totalRecebidoMensal, true),
      deltaMoM:          acum ? metricas.deltaRecebido    : metricas.deltaRecebidoMensal,
      deltaYoY:          acum ? metricas.yoyRecebido      : metricas.yoyRecebidoMensal,
      tooltipHero:       acum ? 'Clientes Ativos + Quitados' : 'Recebido líquido no mês',
      valorSecundario:   acum
        ? fmtR(metricas.totalRecebidoGross, true)
        : fmtR(metricas.totalRecebidoGrossMensal, true),
      labelSecundario:   acum ? 'RECEBIDO ACUMULADO + DISTRATOS' : 'RECEBIDO BRUTO NO MÊS',
      tooltipSecundario: acum
        ? 'Clientes Ativos + Quitados + Distratos'
        : 'Inclui distratos recebidos no mês',
      cor:               '#10b981',
      bordaCor:          '#10b981',
      anosCampo:         'mediaRecebido',
      totalCampo:        'totalRecebido',
      labelAno:          'Média recebido/mês por ano',
      labelAnoSoma:      'Total recebido por ano',
      tipoAno:           'moeda',
      Icon: () => (
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" stroke="#10b981" strokeWidth="2"/>
          <path d="M9 12l2 2 4-4" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
    },
    {
      titulo:            acum ? 'Inadimplência Acumulada' : 'Inadimplência Mensal',
      isInadimpl:        true,
      valorHero:         formatarPercentual(inadimVal),
      valorHeroAbs:      acum ? metricas.inadimplenciaAbsolutaAcumulada : metricas.inadimplenciaAbsolutaMensal,
      deltaMoM:          acum ? metricas.deltaInadimplencia    : metricas.deltaInadimplenciaMes,
      deltaYoY:          acum ? metricas.yoyInadimplencia      : metricas.yoyInadimplenciaMes,
      deltaInvertida:    true,
      tooltipHero:       acum
        ? 'Do total vencido acumulado no portfólio, quanto está sem pagar'
        : 'Do total gerado no mês, quanto foi vencido e não pago',
      valorSecundario:   acum
        ? formatarPercentual(metricas.inadimplenciaU12mAcumulada)
        : formatarPercentual(metricas.inadimplenciaU12mMensal),
      valorSecundarioAbs: acum
        ? metricas.inadimplenciaU12mAbsAcumulada
        : metricas.inadimplenciaU12mAbsMensal,
      labelSecundario:   acum ? 'MÉDIA U12M ACUMULADA' : 'MÉDIA U12M MENSAL',
      tooltipSecundario: acum
        ? 'Média dos últimos 12 meses de inadimplência acumulada no portfólio'
        : 'Média dos últimos 12 meses de inadimplência mensal no portfólio',
      cor:               inadimCor,
      bordaCor:          inadimCor,
      anosCampo:         acum ? 'mediaInadimpl'    : 'mediaInadimplMensal',
      anosCampoAbs:      acum ? 'mediaInadimplAbs' : 'mediaInadimplMensalAbs',
      labelAno:          acum ? 'Inadim. acumulada por ano' : 'Inadim. mensal por ano',
      tipoAno:           'pct',
      Icon: () => (
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
          <path d="M12 2L3 7v5c0 5.25 3.9 9.74 9 11 5.1-1.26 9-5.75 9-11V7L12 2z"
            stroke={inadimCor} strokeWidth="2" strokeLinejoin="round"/>
          <path d="M12 8v5" stroke={inadimCor} strokeWidth="2.5" strokeLinecap="round"/>
          <circle cx="12" cy="16.5" r="1" fill={inadimCor}/>
        </svg>
      ),
    },
    {
      titulo:       acum ? 'Eficiência de Cobrança' : 'Eficiência de Cobrança Mensal',
      valorHero:    acum
        ? (metricas.eficienciaMediaHistorica != null ? formatarPercentual(metricas.eficienciaMediaHistorica) : '—')
        : (metricas.eficienciaCobranca       != null ? formatarPercentual(metricas.eficienciaCobranca)       : '—'),
      deltaMoM:     metricas.deltaEficiencia,
      deltaYoY:     metricas.yoyEficiencia,
      tooltipHero:  acum
        ? 'Média histórica · (Recebido em dia + Recuperação) / Boletado'
        : 'Mês atual · (Recebido em dia + Recuperação) / Boletado',
      cor:          corEfic,
      bordaCor:     corEfic,
      anosCampo:    'mediaEficiencia',
      labelAno:     'Eficiência média por ano',
      tipoAno:      'pct',
      Icon: () => (
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
          <path d="M22 12h-4l-3 9L9 3l-3 9H2" stroke={corEfic} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
    },
  ]

  return (
    <div className="grid gap-4 mb-6" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
      {cards.map((card, i) => (
        <div
          key={i}
          className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col"
          style={{ borderLeftWidth: '3px', borderLeftColor: card.bordaCor }}
        >
          {/* Topo: título + ícone */}
          <div className="flex justify-between items-start mb-2.5">
            <h3 className="text-slate-500 text-[11px] font-bold m-0 uppercase tracking-[0.6px] leading-[1.4] shrink min-w-0 truncate mr-2">
              {card.titulo}
            </h3>
            <card.Icon />
          </div>

          {/* Área de valores */}
          <div className="flex-1 min-h-[116px]">
            <div className="flex items-baseline gap-1.5 mb-1.5 flex-wrap">
              <span className="text-[28px] font-extrabold leading-none tracking-[-1px]" style={{ color: card.cor }}>
                {card.valorHero}
              </span>
              {card.valorHeroAbs != null && (
                <span className="text-slate-400 text-[13px] font-semibold leading-none">/ {fmtR(card.valorHeroAbs, true)}</span>
              )}
              {card.tooltipHero && <TooltipIcon text={card.tooltipHero} cor={card.cor} />}
            </div>
            <div className="flex items-center gap-1.5 mb-2 min-h-[20px]">
              <DeltaBadge label="MoM" valor={card.deltaMoM} invert={card.deltaInvertida} />
              <DeltaBadge label="YoY" valor={card.deltaYoY} invert={card.deltaInvertida} />
            </div>

            {card.valorSecundario && (
              <div className="mt-1 min-h-[36px]">
                {card.labelSecundario && (
                  <span className="block text-slate-400 text-[8px] font-bold uppercase tracking-[0.5px] mb-px">
                    {card.labelSecundario}
                  </span>
                )}
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-base font-bold opacity-60" style={{ color: card.cor }}>
                    {card.valorSecundario}
                  </span>
                  {card.valorSecundarioAbs != null && (
                    <span className="text-slate-400 text-[11px] font-normal">/ {fmtR(card.valorSecundarioAbs, true)}</span>
                  )}
                  {card.tooltipSecundario && <TooltipIcon text={card.tooltipSecundario} cor={card.cor} />}
                </div>
              </div>
            )}
            {!card.valorSecundario && <div className="min-h-[36px]" />}
          </div>

          {/* Breakdown por ano */}
          {(() => {
            const labelAtivo = card.tipoAno === 'moeda' && modoCards === 'soma'
              ? card.labelAnoSoma
              : card.labelAno

            return (
              <div className={clsx('border-t-2 border-slate-100 pt-2.5 mt-3.5', compact && 'hidden')}>
                <div className="flex justify-between items-center mb-1.5">
                  <p className="text-slate-400 text-[9px] font-bold uppercase tracking-[0.5px] m-0">
                    {labelAtivo}
                  </p>
                  {!card.isInadimpl && card.tipoAno === 'moeda' && (
                    <TogglePill modo={modoCards} onChange={setModoCards} />
                  )}
                </div>
                {anos.map(([ano, d]) => (
                  <LinhaAno
                    key={ano}
                    ano={ano}
                    media={d[card.anosCampo]}
                    total={card.totalCampo ? d[card.totalCampo] : null}
                    modo={modoCards}
                    projetado={d.projetado}
                    tipo={card.tipoAno}
                    valorAbs={card.anosCampoAbs ? d[card.anosCampoAbs] : null}
                  />
                ))}
              </div>
            )
          })()}
        </div>
      ))}
    </div>
  )
}
