import { useState, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { formatarPercentual } from '../utils/dataUtils'

// ── Converte decimal → percentual legível (0.0038 → "0.38%") ─────────────────
const pct = (v) => v != null && !isNaN(v) ? formatarPercentual(v * 100) : '—'

// ── Tooltip via portal — evita ser cortado por overflow ou z-index de tabela ──
function InfoTooltip({ text }) {
  const [rect, setRect] = useState(null)
  const ref = useRef(null)

  const show = () => {
    if (ref.current) setRect(ref.current.getBoundingClientRect())
  }
  const hide = () => setRect(null)

  return (
    <span ref={ref} style={{ display: 'inline-block', marginLeft: '5px', verticalAlign: 'middle' }}>
      <span
        onMouseEnter={show}
        onMouseLeave={hide}
        style={{
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          width: '15px', height: '15px',
          background: 'rgba(255,255,255,0.30)', border: '1.5px solid rgba(255,255,255,0.75)',
          borderRadius: '50%', color: '#ffffff', fontSize: '9px', fontWeight: '900',
          cursor: 'help', flexShrink: 0, lineHeight: 1,
        }}
      >
        i
      </span>

      {rect && createPortal(
        <div style={{
          position: 'fixed',
          left: rect.left + rect.width / 2,
          top: rect.top - 10,
          transform: 'translate(-50%, -100%)',
          background: '#001840',
          color: '#e2e8f0',
          padding: '12px 14px',
          borderRadius: '8px',
          fontSize: '11.5px',
          fontWeight: '400',
          lineHeight: 1.65,
          width: '268px',
          zIndex: 99999,
          boxShadow: '0 10px 30px rgba(0,0,0,0.55)',
          whiteSpace: 'pre-line',
          textAlign: 'left',
          pointerEvents: 'none',
          border: '1px solid rgba(100,150,255,0.2)',
        }}>
          {text}
        </div>,
        document.body
      )}
    </span>
  )
}

// ── Cabeçalho de coluna com categoria + nome + tooltip ────────────────────────
function ThCell({ categoria, label, tooltip, style }) {
  return (
    <th style={{ ...style, verticalAlign: 'bottom', padding: '8px 10px' }}>
      <div style={{
        fontSize: '9px', color: 'rgba(255,255,255,0.72)',
        fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px',
        marginBottom: '4px', whiteSpace: 'nowrap',
      }}>
        {categoria}
      </div>
      <div style={{ fontSize: '12px', color: '#ffffff', fontWeight: '800', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', letterSpacing: '-0.1px' }}>
        {label}
        {tooltip && <InfoTooltip text={tooltip} />}
      </div>
    </th>
  )
}

// ── Ícone de tendência ────────────────────────────────────────────────────────
function TendenciaIcon({ slope }) {
  if (slope == null) return <span style={{ color: '#94a3b8', fontSize: '12px' }}>—</span>
  if (slope < -0.000001) return <span style={{ color: '#10b981', fontSize: '16px', fontWeight: '800' }}>↓</span>
  if (slope > 0.000001)  return <span style={{ color: '#ef4444', fontSize: '16px', fontWeight: '800' }}>↑</span>
  return <span style={{ color: '#f59e0b', fontSize: '16px', fontWeight: '800' }}>→</span>
}

// ── Cores por nível de inadimplência (valores em decimal) ─────────────────────
function cellCor(v) {
  if (v == null) return '#64748b'
  if (v > 0.10) return '#ef4444'
  if (v > 0.05) return '#f59e0b'
  return '#10b981'
}

function diffCor(v) {
  if (v == null) return '#64748b'
  if (v > 0.001)  return '#ef4444'
  if (v < -0.001) return '#10b981'
  return '#64748b'
}

// ── Seta de variação entre dois períodos ─────────────────────────────────────
function DeltaPeriodo({ atual, anterior }) {
  if (atual == null || anterior == null) return null
  const delta = atual - anterior
  if (Math.abs(delta) < 0.0001) return null
  const cor  = delta > 0 ? '#ef4444' : '#10b981'
  const seta = delta > 0 ? '▲' : '▼'
  return (
    <span style={{ color: cor, fontSize: '9px', fontWeight: '700', marginLeft: '3px', display: 'block' }}>
      {seta} {pct(Math.abs(delta))}
    </span>
  )
}

// ── Mapeamentos ───────────────────────────────────────────────────────────────
const LABEL_DIMENSAO = {
  empreendimento: 'Empreendimento',
  gestor:         'Gestor',
  cluster:        'Cluster',
  tipologia:      'Tipologia',
  vertical:       'Vertical',
  holding:        'Holding',
}

function getValoresAtivos(tipoAtivo, dimensoesAtivas) {
  if (!dimensoesAtivas) return null
  if (tipoAtivo === 'empreendimento') return dimensoesAtivas.empreendimentos
  if (tipoAtivo === 'gestor')         return dimensoesAtivas.gestores
  if (tipoAtivo === 'cluster')        return dimensoesAtivas.clusters
  if (tipoAtivo === 'tipologia' || tipoAtivo === 'vertical') return dimensoesAtivas.tipologias
  return null
}

// ── Textos dos tooltips ───────────────────────────────────────────────────────
const TT = {
  historica: `Média mensal de inadimplência de todo o histórico disponível do projeto.

É o patamar "normal" desse ativo — o nível estrutural de risco documentado ao longo do tempo. Use como âncora: qualquer período acima do Histórico indica deterioração. Acima de 5% exige plano de ação formal.`,

  ano: (a) => `Média mensal de inadimplência no ano ${a}.

Compare com os anos anteriores: trajetória crescente ano a ano indica que o gestor está perdendo controle. As setas ▲▼ mostram a variação vs. o ano anterior. É a régua de desempenho anual.`,

  u12m: `Média mensal dos últimos 12 meses.

Se estiver abaixo do Histórico → o projeto melhorou estruturalmente.
Se estiver acima do Histórico → pode ser início de deterioração, não apenas ruído pontual.
Compare sempre com Últ. 6 Meses: se Últ.6M > Últ.12M, a piora está acelerando.`,

  u6m: `Média mensal dos últimos 6 meses — o termômetro mais imediato do projeto.

Quando Últ.6M > Últ.12M → inadimplência acelerando. Aja agora antes de virar tendência.
Quando Últ.6M < Histórico → projeto no melhor momento recente.
É o dado mais sensível a mudanças de gestão ou de mercado.`,

  meta: `Meta de inadimplência mensal calculada estatisticamente com base no histórico do próprio projeto.

Não é arbitrária — representa o nível atingível considerando o perfil real de risco desse ativo. Use para cobrar resultado dos gestores com respaldo técnico e objetivo.`,

  vsMeta: `Diferença entre a média histórica e a meta sugerida.

VERMELHO (+ positivo) → inadimplência acima da meta, gestão abaixo do esperado.
VERDE (- negativo) → inadimplência abaixo da meta, performance superior.

É a régua objetiva de desempenho. Projetos cronicamente no vermelho precisam de revisão de estratégia.`,

  proj3m: `Estimativa de inadimplência para os próximos 3 meses se a tendência recente continuar.

Como é calculada: drift mensal = (Últ.6M − Últ.12M) ÷ 6. Proj. = Últ.6M + drift × 3.

Use para antecipar problemas antes que virem inadimplência acumulada e priorizar onde concentrar esforços de cobrança. Estimativa indicativa — não substitui análise detalhada.`,

  tendencia: `Direção da inadimplência nos últimos 6 meses, calculada por regressão linear.

↑ Piorando — inadimplência em alta
↓ Melhorando — inadimplência em queda
→ Estável — sem variação significativa

Atenção: um projeto com 2% mas com ↑ constante pode ser mais preocupante do que um com 6% mas com ↓. Leia sempre junto com Últ. 6 Meses.`,

  volatilidade: `Desvio padrão mensal da inadimplência ao longo do histórico.

ALTA volatilidade → projeto imprevisível, difícil de gerir e projetar.
BAIXA volatilidade → comportamento consistente, mesmo que ruim, é mais gerenciável.

Combine com a Tendência para o diagnóstico completo: volátil + ↑ = cenário de maior risco.`,

  meses: `Quantidade de meses de histórico real utilizados nos cálculos.

Abaixo de 12 meses (exibido em laranja) → métricas ainda imaturas. Histórico, Meta e Projeção têm menor confiabilidade. Use com cautela para decisões estruturais ou definição de metas de longo prazo.`,
}

// ── Componente principal ──────────────────────────────────────────────────────
export function ComparativeTable({ dados, dimensoesAtivas }) {
  const [dimensaoSel, setDimensaoSel] = useState(null)

  const tiposDisponiveis = useMemo(() => {
    if (!dados || dados.length === 0) return []
    return [...new Set(dados.map(r => r.dimensao_tipo).filter(Boolean))].sort()
  }, [dados])

  const anos = useMemo(() => {
    if (!dados || dados.length === 0) return []
    const all = [...new Set(dados.map(r => r.janela).filter(j => /^\d{4}$/.test(j)))]
    return all.sort()
  }, [dados])

  const tipoAtivo = dimensaoSel ?? tiposDisponiveis[0] ?? null

  const pivot = useMemo(() => {
    if (!tipoAtivo) return []
    let rows = dados.filter(r => r.dimensao_tipo === tipoAtivo)

    const valoresAtivos = getValoresAtivos(tipoAtivo, dimensoesAtivas)
    if (valoresAtivos && valoresAtivos.length > 0) {
      rows = rows.filter(r => valoresAtivos.includes(r.dimensao_valor))
    }

    const map = {}
    rows.forEach(r => {
      const key = r.dimensao_valor ?? ''
      if (!map[key]) map[key] = {}
      const j = r.janela
      if (!map[key][j] || (r.meses_validos ?? 0) > (map[key][j].meses_validos ?? 0)) {
        map[key][j] = r
      }
    })

    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
  }, [dados, tipoAtivo, dimensoesAtivas])

  if (!dados || dados.length === 0) {
    return (
      <div style={{ padding: '60px 20px', textAlign: 'center' }}>
        <p style={{ color: '#64748b', fontSize: '14px', margin: 0 }}>
          Nenhum dado de análise disponível
        </p>
      </div>
    )
  }

  const labelColuna = LABEL_DIMENSAO[tipoAtivo] ?? tipoAtivo ?? 'Dimensão'

  const BtnSel = ({ ativo, onClick, children }) => (
    <button onClick={onClick} style={{
      padding: '4px 11px',
      background: ativo ? '#1e3a5f' : 'transparent',
      border: `1px solid ${ativo ? '#1e3a5f' : '#cbd5e1'}`,
      borderRadius: '12px',
      color: ativo ? '#ffffff' : '#64748b',
      fontSize: '11px', fontWeight: '700', cursor: 'pointer',
    }}>
      {children}
    </button>
  )

  // Estilos base das células
  const thBase = {
    background: '#1e3a5f',
    textAlign: 'right',
    minWidth: '90px',
  }
  const thSep = {
    ...thBase,
    borderLeft: '1px solid rgba(255,255,255,0.18)',
  }
  const tdBase = {
    padding: '7px 10px', fontSize: '12px', fontWeight: '500',
    borderBottom: '1px solid #E7E6E6', textAlign: 'right', whiteSpace: 'nowrap',
  }
  const tdSep = { ...tdBase, borderLeft: '1px solid #E7E6E6' }

  const janelasCols = ['total', ...anos, 'ultimos_12m', 'ultimos_6m']
  const nCols = janelasCols.length + 6

  return (
    <div>
      {/* Seletor de dimensão */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap',
        padding: '10px 16px', background: '#f8fafc', borderBottom: '1px solid #E7E6E6',
      }}>
        <span style={{ color: '#64748b', fontSize: '10px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Analisar por:
        </span>
        {tiposDisponiveis.map(tipo => (
          <BtnSel key={tipo} ativo={tipoAtivo === tipo} onClick={() => setDimensaoSel(tipo)}>
            {LABEL_DIMENSAO[tipo] ?? tipo}
          </BtnSel>
        ))}
        <span style={{ marginLeft: 'auto', color: '#94a3b8', fontSize: '10px' }}>
          {pivot.length} {pivot.length === 1 ? 'registro' : 'registros'}
        </span>
      </div>

      {/* Legenda de cores */}
      <div style={{
        padding: '6px 16px', background: '#f1f5f9', borderBottom: '1px solid #E7E6E6',
        display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap',
      }}>
        <span style={{ fontSize: '9px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Passe o mouse no ⓘ de cada coluna para entender o que ela representa
        </span>
        <div style={{ display: 'flex', gap: '14px', marginLeft: 'auto' }}>
          <span style={{ fontSize: '9px', color: '#10b981', fontWeight: '700' }}>■ Abaixo de 5%</span>
          <span style={{ fontSize: '9px', color: '#f59e0b', fontWeight: '700' }}>■ 5% a 10%</span>
          <span style={{ fontSize: '9px', color: '#ef4444', fontWeight: '700' }}>■ Acima de 10%</span>
        </div>
      </div>

      {/* Tabela */}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '1000px' }}>
          <thead>
            <tr style={{ background: '#1e3a5f' }}>

              {/* Dimensão */}
              <th style={{
                padding: '8px 12px', background: '#1e3a5f', textAlign: 'left',
                minWidth: '180px', borderRight: '2px solid rgba(255,255,255,0.2)',
                verticalAlign: 'bottom',
              }}>
                <div style={{ fontSize: '8px', color: 'rgba(255,255,255,0.45)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '3px' }}>
                  Dimensão selecionada
                </div>
                <div style={{ fontSize: '11px', color: '#ffffff', fontWeight: '700' }}>
                  {labelColuna}
                </div>
              </th>

              {/* Colunas de período — todas são "Média Mensal de Inadimplência" */}
              {janelasCols.map(j => {
                const isAno = /^\d{4}$/.test(j)
                const categoria = 'Inadimpl. média mensal'
                const label = j === 'total'       ? 'Todo o Histórico'
                            : j === 'ultimos_12m' ? 'Últimos 12 Meses'
                            : j === 'ultimos_6m'  ? 'Últimos 6 Meses'
                            : `Ano ${j}`
                const tooltip = j === 'total'       ? TT.historica
                              : j === 'ultimos_12m' ? TT.u12m
                              : j === 'ultimos_6m'  ? TT.u6m
                              : isAno              ? TT.ano(j)
                              : null
                const bg = j === 'ultimos_6m' ? '#162d50' : j === 'ultimos_12m' ? '#1a3560' : '#1e3a5f'
                return (
                  <ThCell
                    key={j}
                    categoria={categoria}
                    label={label}
                    tooltip={tooltip}
                    style={{ ...thBase, background: bg }}
                  />
                )
              })}

              {/* Meta */}
              <ThCell
                categoria="Referência"
                label="Meta Sugerida"
                tooltip={TT.meta}
                style={{ ...thSep, background: '#162d50' }}
              />

              {/* vs Meta */}
              <ThCell
                categoria="Avaliação"
                label="Diferença vs Meta"
                tooltip={TT.vsMeta}
                style={{ ...thBase, background: '#162d50' }}
              />

              {/* Projeção */}
              <ThCell
                categoria="Estimativa"
                label="Próximos 3 Meses"
                tooltip={TT.proj3m}
                style={{ ...thSep, background: '#0f2440' }}
              />

              {/* Tendência */}
              <ThCell
                categoria="Análise"
                label="Tendência (6M)"
                tooltip={TT.tendencia}
                style={{ ...thSep, textAlign: 'center', minWidth: '80px' }}
              />

              {/* Volatilidade */}
              <ThCell
                categoria="Análise"
                label="Variação Mensal"
                tooltip={TT.volatilidade}
                style={{ ...thBase }}
              />

              {/* Meses */}
              <ThCell
                categoria="Qualidade dos dados"
                label="Meses de Histórico"
                tooltip={TT.meses}
                style={{ ...thBase, minWidth: '80px' }}
              />

            </tr>
          </thead>
          <tbody>
            {pivot.length === 0 ? (
              <tr>
                <td colSpan={nCols} style={{ ...tdBase, textAlign: 'center', color: '#94a3b8', padding: '30px' }}>
                  Nenhum dado para a seleção atual
                </td>
              </tr>
            ) : pivot.map(([dimValor, periodos], i) => {
              const rowTotal = periodos['total']
              const rowU12m  = periodos['ultimos_12m']
              const rowU6m   = periodos['ultimos_6m']

              const mediaTotal = rowTotal?.media_ponderada_mensal ?? null
              const mediaU12m  = rowU12m?.media_ponderada_mensal ?? null
              const mediaU6m   = rowU6m?.media_ponderada_mensal ?? null
              const meta       = rowTotal?.meta_sugerida_mensal ?? null
              const diffMeta   = mediaTotal != null && meta != null ? mediaTotal - meta : null

              const proj3m = (() => {
                if (mediaU6m == null || mediaU12m == null) return null
                const drift = (mediaU6m - mediaU12m) / 6
                return mediaU6m + drift * 3
              })()

              const slopeRow = rowU6m ?? rowTotal
              const mesesVal = rowTotal?.meses_validos ?? null
              const bgRow    = i % 2 === 0 ? '#ffffff' : '#f8fafc'

              return (
                <tr
                  key={i}
                  style={{ background: bgRow }}
                  onMouseEnter={e => e.currentTarget.style.background = '#EFF6FF'}
                  onMouseLeave={e => e.currentTarget.style.background = bgRow}
                >
                  {/* Nome */}
                  <td style={{
                    ...tdBase, textAlign: 'left', fontWeight: '600', color: '#1e3a5f',
                    borderRight: '2px solid #E7E6E6', maxWidth: '220px',
                    overflow: 'hidden', textOverflow: 'ellipsis',
                  }}>
                    {dimValor || '—'}
                  </td>

                  {/* Células de período */}
                  {janelasCols.map(j => {
                    const row    = periodos[j]
                    const media  = row?.media_ponderada_mensal ?? null
                    const isAno  = /^\d{4}$/.test(j)
                    const anoIdx = isAno ? anos.indexOf(j) : -1
                    const anoAnt = anoIdx > 0 ? anos[anoIdx - 1] : null
                    const mediaAnt = anoAnt ? (periodos[anoAnt]?.media_ponderada_mensal ?? null) : null
                    const bg = j === 'ultimos_6m' ? 'rgba(22,45,80,0.05)' : j === 'ultimos_12m' ? 'rgba(22,45,80,0.03)' : undefined

                    return (
                      <td key={j} style={{ ...tdBase, color: cellCor(media), fontWeight: '700', background: bg, verticalAlign: 'middle' }}>
                        {pct(media)}
                        {isAno && <DeltaPeriodo atual={media} anterior={mediaAnt} />}
                      </td>
                    )
                  })}

                  {/* Meta */}
                  <td style={{ ...tdSep, color: '#64748b', background: 'rgba(22,45,80,0.05)' }}>
                    {pct(meta)}
                  </td>

                  {/* vs Meta */}
                  <td style={{ ...tdBase, color: diffCor(diffMeta), fontWeight: '700', background: 'rgba(22,45,80,0.05)' }}>
                    {diffMeta != null
                      ? (diffMeta > 0 ? '+' : '') + pct(Math.abs(diffMeta))
                      : '—'}
                  </td>

                  {/* Proj. 3M */}
                  <td style={{ ...tdSep, color: cellCor(proj3m), fontWeight: '700', background: 'rgba(15,36,64,0.06)', verticalAlign: 'middle' }}>
                    {pct(proj3m)}
                    {proj3m != null && mediaU6m != null && (
                      <DeltaPeriodo atual={proj3m} anterior={mediaU6m} />
                    )}
                  </td>

                  {/* Tendência */}
                  <td style={{ ...tdSep, textAlign: 'center' }}>
                    <TendenciaIcon slope={slopeRow?.slope_mensal} />
                  </td>

                  {/* Volatilidade */}
                  <td style={{ ...tdBase, color: '#64748b' }}>
                    {pct(rowTotal?.desvio_mensal)}
                  </td>

                  {/* Meses */}
                  <td style={{
                    ...tdBase,
                    color: (mesesVal ?? 0) < 12 ? '#f59e0b' : '#64748b',
                    fontWeight: (mesesVal ?? 0) < 12 ? '700' : '500',
                  }}>
                    {mesesVal != null ? `${mesesVal} meses` : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Rodapé informativo */}
      <div style={{
        padding: '8px 16px', background: '#f8fafc', borderTop: '1px solid #E7E6E6',
        display: 'flex', gap: '24px', flexWrap: 'wrap', alignItems: 'center',
      }}>
        <span style={{ fontSize: '9px', color: '#94a3b8' }}>
          ▲▼ junto ao ano = variação vs. ano anterior
        </span>
        <span style={{ fontSize: '9px', color: '#94a3b8' }}>
          Próximos 3 Meses = extrapolação linear da tendência recente (Últ.6M + drift × 3) — estimativa indicativa
        </span>
        <span style={{ fontSize: '9px', color: '#f59e0b', fontWeight: '600' }}>
          Meses em laranja = histórico curto, métricas com menor confiabilidade
        </span>
      </div>
    </div>
  )
}
