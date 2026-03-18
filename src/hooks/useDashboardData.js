// src/hooks/useDashboardData.js
import { useState, useEffect, useMemo } from 'react'
import { getDadosMensais, getEstatisticas, getEstruturalDesempenho } from '../services/dashboardService'

export function useDashboardData() {
  const [dadosBrutos, setDadosBrutos]                       = useState([])
  const [dadosEstatisticasBrutos, setDadosEstatisticasBrutos] = useState([])
  const [dadosEstruturaisBrutos, setDadosEstruturaisBrutos]   = useState([])
  const [loading, setLoading]             = useState(true)
  const [loadingEstruturais, setLoadingEstruturais] = useState(false)
  const [error, setError]                 = useState(null)

  // ── Filtros de dimensão — arrays para multi-select ────────────────────────
  const [tipologiasSel,      setTipologiasSel]      = useState([])
  const [gestoresSel,        setGestoresSel]        = useState([])
  const [clustersSel,        setClustersSel]        = useState([])
  const [empreendimentosSel, setEmpreendimentosSel] = useState([])
  // Tier filter — set externally from Dashboard when user clicks a tier bar
  const [tierEmpsSel,        setTierEmpsSel]        = useState([])

  // ── Filtro de período (só afeta a tabela) — array para multi-select ──────
  const [periodos, setPeriodos] = useState(['todos'])

  // ── Filtro de período customizado (de/até em YYYY-MM) ─────────────────────
  const [customRange, setCustomRange] = useState({ start: '', end: '' })

  // ── Carrega todos os dados uma única vez ──────────────────────────────────
  useEffect(() => {
    setLoading(true)
    Promise.all([getDadosMensais({}), getEstatisticas(), getEstruturalDesempenho()])
      .then(([mensal, stats, estrutural]) => {
        setDadosBrutos(mensal)
        setDadosEstatisticasBrutos(stats)
        setDadosEstruturaisBrutos(estrutural)
        setLoading(false)
      })
      .catch(err => { setError(err.message); setLoading(false) })
  }, [])

  // Lazy load — só busca ao clicar em "Análise de Desempenho" (ou prefetch automático)
  const carregarEstruturais = useMemo(() => {
    const _state = { iniciado: false }
    return () => {
      if (_state.iniciado) return
      _state.iniciado = true
      setLoadingEstruturais(true)
      getEstruturalDesempenho()
        .then(data => { setDadosEstruturaisBrutos(data); setLoadingEstruturais(false) })
        .catch(() => setLoadingEstruturais(false))
    }
  }, [])

  // Estrutural agora já carrega no bootstrap inicial.

  // ── Handlers — toggle add/remove de cada dimensão ─────────────────────────
  const handlers = useMemo(() => {
    const makeToggle = (setter) => (val, multi) => {
      if (!val) {
        setter([])
        return
      }
      setter(prev => {
        if (!multi) {
          // modo single: alterna entre [val] e []
          return prev.length === 1 && prev[0] === val ? [] : [val]
        }
        // modo multi: adiciona ou remove
        return prev.includes(val) ? prev.filter(x => x !== val) : [...prev, val]
      })
    }

    const togglePeriodo = (val, multi) => {
      if (!val || val === 'todos' || val === '6m' || val === '12m') {
        // base options: always single-select, replace everything
        setPeriodos([val || 'todos'])
      } else {
        // year-based options
        if (!multi) {
          setPeriodos(prev =>
            prev.length === 1 && prev[0] === val ? ['todos'] : [val]
          )
        } else {
          setPeriodos(prev => {
            if (prev.includes(val)) {
              const next = prev.filter(x => x !== val)
              return next.length === 0 ? ['todos'] : next
            }
            // remove base options when adding a year
            const sem = prev.filter(x => x !== 'todos' && x !== '6m' && x !== '12m')
            return [...sem, val]
          })
        }
      }
    }

    return {
      toggleTipologia:      makeToggle(setTipologiasSel),
      toggleGestor:         makeToggle(setGestoresSel),
      toggleCluster:        makeToggle(setClustersSel),
      toggleEmpreendimento: makeToggle(setEmpreendimentosSel),
      setTierEmps:          setTierEmpsSel,
      togglePeriodo,
      setCustomRange,
      limparFiltros: () => {
        setTipologiasSel([])
        setGestoresSel([])
        setClustersSel([])
        setEmpreendimentosSel([])
        setPeriodos(['todos'])
        setCustomRange({ start: '', end: '' })
      },
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Estatísticas — estrutura pivotada por dimensao_tipo/dimensao_valor ───
  const dadosEstatisticasFiltrados = dadosEstatisticasBrutos

  // ── Dados estruturais — filtrados pelas dimensões ativas ─────────────────
  const dadosEstruturais = useMemo(() => {
    return dadosEstruturaisBrutos.filter(row => {
      if (tipologiasSel.length      && !tipologiasSel.includes(row.vertical))              return false
      if (gestoresSel.length        && !gestoresSel.includes(row.gestor))                  return false
      if (clustersSel.length        && !clustersSel.includes(row.cluster))                 return false
      if (empreendimentosSel.length && !empreendimentosSel.includes(row.nome_empreendimento)) return false
      if (tierEmpsSel.length        && !tierEmpsSel.includes(row.nome_empreendimento))     return false
      return true
    })
  }, [dadosEstruturaisBrutos, tipologiasSel, gestoresSel, clustersSel, empreendimentosSel, tierEmpsSel])

  // ── Filtragem client-side por dimensão ───────────────────────────────────
  const dadosFiltrados = useMemo(() => {
    return dadosBrutos.filter(row => {
      if (tipologiasSel.length      && !tipologiasSel.includes(row.tipologia))              return false
      if (gestoresSel.length        && !gestoresSel.includes(row.gestor))                  return false
      if (clustersSel.length        && !clustersSel.includes(row.cluster))                 return false
      if (empreendimentosSel.length && !empreendimentosSel.includes(row.nome_empreendimento)) return false
      if (tierEmpsSel.length        && !tierEmpsSel.includes(row.nome_empreendimento))     return false
      return true
    })
  }, [dadosBrutos, tipologiasSel, gestoresSel, clustersSel, empreendimentosSel, tierEmpsSel])

  // ── Opções bidirecionais — cada dimensão filtrada pelas OUTRAS ativadas ───
  const filtrosDisponiveis = useMemo(() => {
    const opts = (excluirDim, mapFn) => {
      const base = dadosBrutos.filter(row => {
        if (excluirDim !== 'tipologia'      && tipologiasSel.length      && !tipologiasSel.includes(row.tipologia))              return false
        if (excluirDim !== 'gestor'         && gestoresSel.length        && !gestoresSel.includes(row.gestor))                  return false
        if (excluirDim !== 'cluster'        && clustersSel.length        && !clustersSel.includes(row.cluster))                 return false
        if (excluirDim !== 'empreendimento' && empreendimentosSel.length && !empreendimentosSel.includes(row.nome_empreendimento)) return false
        return true
      })
      return [...new Set(base.map(mapFn).filter(Boolean))].sort()
    }

    return {
      tipologias:      opts('tipologia',      r => r.tipologia),
      gestores:        opts('gestor',         r => r.gestor),
      clusters:        opts('cluster',        r => r.cluster),
      empreendimentos: opts('empreendimento', r => r.nome_empreendimento),
    }
  }, [dadosBrutos, tipologiasSel, gestoresSel, clustersSel, empreendimentosSel])

  // ── Agrega dados filtrados por mês ───────────────────────────────────────
  const dadosPorMes = useMemo(() => {
    const agrupado = {}

    dadosFiltrados.forEach(row => {
      const mes = row.competencia
      if (!agrupado[mes]) {
        agrupado[mes] = {
          competencia:                 mes,
          tipo_registro:               row.tipo_registro,
          vencido_mensal:              0,
          boletado_mensal:             0,
          recebido_total_mes:          0,
          recebido_em_dia_mes:         0,
          recebido_antecipado:         0,
          antecipado_meses_anteriores: 0,
          recebido_distratos:          0,
          recebido_recuperacao:        0,
          inadimplencia_mes:           0,
          vencimento_acumulado:              0,
          inadimplencia_acumulada:           0,
          vencimento_ativo_acumulado:        0,
          recebido_total_acumulado:          0,
          recebido_em_dia_acumulado:         0,
          recebido_recuperacao_acumulado:    0,
          recebido_antecipado_acumulado:     0,
          recebido_distratos_acumulado:      0,
        }
      }

      const m = agrupado[mes]
      if (row.tipo_registro === 'historico') m.tipo_registro = 'historico'

      m.vencido_mensal              += row.vencido_mensal              || 0
      m.boletado_mensal             += row.boletado_mensal             || 0
      m.recebido_total_mes          += row.recebido_total_mes          || 0
      m.recebido_em_dia_mes         += row.recebido_em_dia_mes         || 0
      m.recebido_antecipado         += row.recebido_antecipado         || 0
      m.antecipado_meses_anteriores += row.antecipado_meses_anteriores || 0
      m.recebido_distratos          += row.recebido_distratos          || 0
      m.recebido_recuperacao        += row.recebido_recuperacao        || 0
      m.inadimplencia_mes           += row.inadimplencia_mes           || 0
      m.vencimento_acumulado              += row.vencimento_acumulado              || 0
      m.inadimplencia_acumulada           += row.inadimplencia_acumulada           || 0
      m.vencimento_ativo_acumulado        += row.vencimento_ativo_acumulado        || 0
      m.recebido_total_acumulado          += row.recebido_total_acumulado          || 0
      m.recebido_em_dia_acumulado         += row.recebido_em_dia_acumulado         || 0
      m.recebido_recuperacao_acumulado    += row.recebido_recuperacao_acumulado    || 0
      m.recebido_antecipado_acumulado     += row.recebido_antecipado_acumulado     || 0
      m.recebido_distratos_acumulado      += row.recebido_distratos_acumulado      || 0
    })

    return Object.values(agrupado)
      .map(mes => ({
        ...mes,
        pct_inadimplencia_mes: mes.vencido_mensal > 0
          ? (mes.inadimplencia_mes / mes.vencido_mensal) * 100 : 0,
        pct_adimplencia_mes: mes.vencido_mensal > 0
          ? (mes.recebido_em_dia_mes / mes.vencido_mensal) * 100 : 0,
        pct_inadimplencia_acumulada: mes.vencimento_acumulado > 0
          ? (mes.inadimplencia_acumulada / mes.vencimento_acumulado) * 100 : 0,
        pct_inadimplencia_acumulada_ativa: mes.vencimento_ativo_acumulado > 0
          ? (mes.inadimplencia_acumulada / mes.vencimento_ativo_acumulado) * 100 : 0,
      }))
      .sort((a, b) => new Date(a.competencia) - new Date(b.competencia))
  }, [dadosFiltrados])

  // ── dadosPorMesTela — filtrado por período (somente para a tabela) ─────────
  const dadosPorMesTela = useMemo(() => {
    // Intervalo customizado tem prioridade sobre presets
    if (customRange.start && customRange.end) {
      const s = customRange.start
      const e = customRange.end
      return dadosPorMes.filter(m => {
        const ym = m.competencia.slice(0, 7)
        return ym >= s && ym <= e
      })
    }

    const hist = dadosPorMes.filter(m => m.tipo_registro === 'historico')
    const fut  = dadosPorMes.filter(m => m.tipo_registro === 'futuro')

    let histTela = hist

    // "Todos": mostra projetados até o fim do ano seguinte ao ano de fechamento
    // Ex: fechamento jan/26 → mostra projetados até dez/27
    const closingYear = hist.length > 0
      ? parseInt(hist[hist.length - 1].competencia.slice(0, 4))
      : new Date().getFullYear()
    let futTela = fut.filter(m => parseInt(m.competencia.slice(0, 4)) <= closingYear + 1)

    if (!periodos.includes('todos')) {
      if (periodos.includes('6m')) {
        histTela = hist.slice(-6)
        futTela  = []
      } else if (periodos.includes('12m')) {
        histTela = hist.slice(-12)
        futTela  = []
      } else {
        // ano(s) selecionado(s) — pode ser multi
        const matchAno = m => {
          const ano = m.competencia.slice(0, 4)
          return periodos.some(p => p === '2028+' ? Number(ano) >= 2028 : p === ano)
        }
        histTela = hist.filter(matchAno)
        futTela  = fut.filter(matchAno)
      }
    }

    return [...histTela, ...futTela]
  }, [dadosPorMes, periodos, customRange])

  // ── Metricas para os cards — sempre sobre todos os meses históricos ────────
  const metricas = useMemo(() => {
    const hist = dadosPorMes.filter(m => m.tipo_registro === 'historico')
    const fut  = dadosPorMes.filter(m => m.tipo_registro === 'futuro')
    if (hist.length === 0) return null

    const n      = hist.length
    const ultimo = hist[n - 1]
    const penult = n > 1 ? hist[n - 2] : null

    // Data de referência do dashboard:
    // quando houver base estrutural, ela define o mês de fechamento exibido.
    const competenciaMensalUltimo = ultimo?.competencia ?? null
    const compsEstrut = (dadosEstruturais || []).map(r => r?.competencia).filter(Boolean).sort()
    const competenciaEstruturalUltimo = compsEstrut.length ? compsEstrut[compsEstrut.length - 1] : null
    const competenciaReferenciaDashboard = competenciaEstruturalUltimo || competenciaMensalUltimo || null
    const competenciaFechamento = competenciaReferenciaDashboard
    const fechamentoDefasado = Boolean(
      competenciaMensalUltimo &&
      competenciaEstruturalUltimo &&
      competenciaMensalUltimo !== competenciaEstruturalUltimo
    )

    const delta = (a, b) => (a != null && b != null && b !== 0) ? ((a - b) / b) * 100 : null

    // ── Breakdown por ano (histórico) ──────────────────────────────────────
    const gruposAno = {}
    hist.forEach(m => {
      const ano = m.competencia.slice(0, 4)
      if (!gruposAno[ano]) gruposAno[ano] = []
      gruposAno[ano].push(m)
    })

    const porAno = {}
    Object.entries(gruposAno).forEach(([ano, meses]) => {
      const nA       = meses.length
      const totV     = meses.reduce((s, m) => s + m.vencido_mensal, 0)
      const totB     = meses.reduce((s, m) => s + m.boletado_mensal, 0)
      const totR     = meses.reduce((s, m) => s + m.recebido_total_mes, 0)
      const totI     = meses.reduce((s, m) => s + m.pct_inadimplencia_acumulada, 0)
      const totImes  = meses.reduce((s, m) => s + m.pct_inadimplencia_mes, 0)
      const totIAbs    = meses.reduce((s, m) => s + (m.inadimplencia_acumulada || 0), 0)
      const totIMesAbs = meses.reduce((s, m) => s + (m.inadimplencia_mes       || 0), 0)
      const eficM    = meses.filter(m => m.boletado_mensal > 0)
      const mediaEfic = eficM.length > 0
        ? eficM.reduce((s, m) => s + (m.recebido_em_dia_mes + m.recebido_recuperacao) / m.boletado_mensal * 100, 0) / eficM.length
        : null
      porAno[ano]  = {
        nMeses:              nA,
        mediaVencido:        totV / nA,
        mediaBoletado:       totB / nA,
        mediaRecebido:       totR / nA,
        mediaInadimpl:       totI / nA,
        mediaInadimplMensal: totImes / nA,
        mediaInadimplAbs:       totIAbs / nA,
        mediaInadimplMensalAbs: totIMesAbs / nA,
        mediaEficiencia:     mediaEfic,
        totalVencido:        totV,
        totalBoletado:       totB,
        totalRecebido:       totR,
        projetado:           false,
      }
    })

    // Adiciona anos futuros como "projetado"
    const gruposFut = {}
    fut.forEach(m => {
      const ano = m.competencia.slice(0, 4)
      if (!gruposFut[ano]) gruposFut[ano] = []
      gruposFut[ano].push(m)
    })
    Object.entries(gruposFut).forEach(([ano, meses]) => {
      if (!porAno[ano]) {
        const nA   = meses.length
        const totV = meses.reduce((s, m) => s + m.vencido_mensal, 0)
        porAno[ano] = {
          nMeses: nA, mediaVencido: totV / nA, mediaRecebido: null,
          mediaInadimpl: null, totalVencido: totV, totalRecebido: null,
          projetado: true,
        }
      }
    })

    // ── Para o ano de fechamento, combinar hist + proj (realizado + projetado) ──
    const closeYear = ultimo.competencia.slice(0, 4)
    if (gruposFut[closeYear] && gruposAno[closeYear]) {
      const histM = gruposAno[closeYear]
      const futM  = gruposFut[closeYear]
      const all   = [...histM, ...futM]
      const nA    = all.length
      const totV  = all.reduce((s, m) => s + m.vencido_mensal, 0)
      const totB  = all.reduce((s, m) => s + m.boletado_mensal, 0)
      const totR  = histM.reduce((s, m) => s + m.recebido_total_mes, 0)
      const totI    = histM.reduce((s, m) => s + m.pct_inadimplencia_acumulada, 0)
      const totImes = histM.reduce((s, m) => s + m.pct_inadimplencia_mes, 0)
      const totIAbs    = histM.reduce((s, m) => s + (m.inadimplencia_acumulada || 0), 0)
      const totIMesAbs = histM.reduce((s, m) => s + (m.inadimplencia_mes       || 0), 0)
      const eficM = histM.filter(m => m.boletado_mensal > 0)
      const mediaEfic = eficM.length > 0
        ? eficM.reduce((s, m) => s + (m.recebido_em_dia_mes + m.recebido_recuperacao) / m.boletado_mensal * 100, 0) / eficM.length
        : null
      porAno[closeYear] = {
        nMeses:              nA,
        mediaVencido:        totV / nA,
        mediaBoletado:       totB / nA,
        mediaRecebido:       histM.length > 0 ? totR / histM.length : null,
        mediaInadimpl:       histM.length > 0 ? totI / histM.length : null,
        mediaInadimplMensal: histM.length > 0 ? totImes / histM.length : null,
        mediaInadimplAbs:       histM.length > 0 ? totIAbs / histM.length : null,
        mediaInadimplMensalAbs: histM.length > 0 ? totIMesAbs / histM.length : null,
        mediaEficiencia:     mediaEfic,
        totalVencido:        totV,
        totalBoletado:       totB,
        totalRecebido:       totR,
        projetado:           false,
      }
    }

    // ── Alertas de performance ─────────────────────────────────────────────
    const alertas = []
    const inadim  = ultimo.pct_inadimplencia_acumulada

    // Tendência de alta — 3 meses consecutivos
    if (n >= 3) {
      const [a, b, c] = hist.slice(-3).map(m => m.pct_inadimplencia_acumulada)
      if (a < b && b < c)
        alertas.push({ tipo: 'danger', msg: `Inadimplência acumulada em alta há 3 meses consecutivos (${a.toFixed(1)}% → ${b.toFixed(1)}% → ${c.toFixed(1)}%)` })
    }

    // Níveis críticos
    if (inadim > 10)
      alertas.push({ tipo: 'danger', msg: `Inadimplência CRÍTICA: ${inadim.toFixed(1)}% — acima do limite de 10%` })
    else if (inadim > 5)
      alertas.push({ tipo: 'warning', msg: `Inadimplência em zona de atenção: ${inadim.toFixed(1)}% (meta: abaixo de 5%)` })

    // Eficiência de cobrança — (Recebido em dia + Recuperação) / Boletado
    const eficiencia = ultimo.boletado_mensal > 0
      ? ((ultimo.recebido_em_dia_mes + ultimo.recebido_recuperacao) / ultimo.boletado_mensal) * 100 : 0
    const eficienciaAnterior = penult && penult.boletado_mensal > 0
      ? ((penult.recebido_em_dia_mes + penult.recebido_recuperacao) / penult.boletado_mensal) * 100 : null
    if (eficiencia < 70)
      alertas.push({ tipo: 'danger', msg: `Eficiência de cobrança CRÍTICA no último mês: ${eficiencia.toFixed(1)}% (abaixo de 70%)` })
    else if (eficiencia < 85)
      alertas.push({ tipo: 'warning', msg: `Eficiência de cobrança em queda: ${eficiencia.toFixed(1)}%` })

    const totalBoletadoFuturo = fut.reduce((s, m) => s + (m.boletado_mensal || 0), 0)
    const recebidoLiquidoUltimo = (ultimo.recebido_total_acumulado || 0) - (ultimo.recebido_distratos_acumulado || 0)
    const recebidoLiquidoPenult = penult
      ? ((penult.recebido_total_acumulado || 0) - (penult.recebido_distratos_acumulado || 0))
      : null

    const compUltimo = ultimo.competencia
    const ymUltimo = (compUltimo || '').slice(0, 7)
    const anoUltimo = ymUltimo.slice(0, 4)
    const mesUltimo = ymUltimo.slice(5, 7)
    const ymYoY = anoUltimo && mesUltimo
      ? `${String(Number(anoUltimo) - 1)}-${mesUltimo}`
      : null
    const refYoY = ymYoY
      ? [...hist].reverse().find(m => (m.competencia || '').slice(0, 7) === ymYoY) || null
      : null
    const eficienciaYoY = refYoY && refYoY.boletado_mensal > 0
      ? ((refYoY.recebido_em_dia_mes + refYoY.recebido_recuperacao) / refYoY.boletado_mensal) * 100
      : null

    // Médias históricas — panorama de toda a vida do projeto
    const inadimplenciaMediaMensal = hist.length > 0
      ? hist.reduce((s, m) => s + (m.pct_inadimplencia_mes || 0), 0) / hist.length
      : 0
    const inadimplenciaAbsolutaAcumulada = ultimo.inadimplencia_acumulada ?? null
    const inadimplenciaAbsolutaMediaMensal = hist.length > 0
      ? hist.reduce((s, m) => s + (m.inadimplencia_mes || 0), 0) / hist.length
      : 0

    const sumBolHist = hist.reduce((s, m) => s + (m.boletado_mensal || 0), 0)
    const sumRecHist = hist.reduce((s, m) => s + ((m.recebido_em_dia_mes || 0) + (m.recebido_recuperacao || 0)), 0)
    const eficienciaMediaHistorica = sumBolHist > 0 ? (sumRecHist / sumBolHist) * 100 : 0

    const baseMetricas = {
      totalVencido:              ultimo.vencimento_acumulado,
      totalVencidoMensal:        ultimo.vencido_mensal,
      totalRecebido:             recebidoLiquidoUltimo,
      totalRecebidoMensal:       (ultimo.recebido_total_mes || 0) - (ultimo.recebido_distratos || 0),
      totalRecebidoGross:        ultimo.recebido_total_acumulado,
      totalRecebidoGrossMensal:  ultimo.recebido_total_mes,
      totalBoletadoFuturo,
      inadimplenciaAcumulada:    inadim,
      inadimplenciaMes:          ultimo.pct_inadimplencia_mes,
      inadimplenciaMediaMensal,
      inadimplenciaAbsolutaAcumulada,
      inadimplenciaAbsolutaMediaMensal,
      eficienciaCobranca:        eficiencia,
      eficienciaMediaHistorica,
      deltaVencido:           delta(ultimo.vencimento_acumulado,        penult?.vencimento_acumulado),
      deltaVencidoMensal:     delta(ultimo.vencido_mensal,              penult?.vencido_mensal),
      deltaRecebido:          delta(recebidoLiquidoUltimo,              recebidoLiquidoPenult),
      deltaRecebidoMensal:    delta(
        (ultimo.recebido_total_mes || 0) - (ultimo.recebido_distratos || 0),
        penult ? (penult.recebido_total_mes || 0) - (penult.recebido_distratos || 0) : null),
      deltaInadimplencia:     delta(inadim,                             penult?.pct_inadimplencia_acumulada),
      deltaEficiencia:        delta(eficiencia,                         eficienciaAnterior),
      yoyVencido:             delta(ultimo.vencimento_acumulado,        refYoY?.vencimento_acumulado),
      yoyVencidoMensal:       delta(ultimo.vencido_mensal,              refYoY?.vencido_mensal),
      yoyRecebido:            delta(recebidoLiquidoUltimo,              refYoY ? ((refYoY.recebido_total_acumulado || 0) - (refYoY.recebido_distratos_acumulado || 0)) : null),
      yoyRecebidoMensal:      delta(
        (ultimo.recebido_total_mes || 0) - (ultimo.recebido_distratos || 0),
        refYoY ? (refYoY.recebido_total_mes || 0) - (refYoY.recebido_distratos || 0) : null),
      yoyInadimplencia:       delta(inadim,                             refYoY?.pct_inadimplencia_acumulada),
      yoyEficiencia:          delta(eficiencia,                         eficienciaYoY),
      porAno,
      competenciaReferenciaDashboard,
      competenciaFechamento,
      competenciaUltimo:  ultimo.competencia,
      competenciaUltimoMensal: competenciaMensalUltimo,
      competenciaUltimoEstrutural: competenciaEstruturalUltimo,
      fechamentoDefasado,
      competenciaAnterior: penult?.competencia ?? null,
        competenciaYoY:     refYoY?.competencia ?? null,
      nMeses:             n,
      alertas,
    }

    // Sobrescreve campos de inadimplência com origem oficial:
    // sandbox.tgcore_mesa_equity.tb_inadimplencia_fisica_financiamento
    if (!dadosEstruturais || dadosEstruturais.length === 0) return baseMetricas

    // Deduplicar: a tabela física pode ter múltiplos snapshot_dates por (empreendimento, competencia).
    // Mantém apenas o snapshot mais recente para não inflar somas de R$.
    const _latestSnap = {}
    dadosEstruturais.forEach((r) => {
      if (!r.nome_empreendimento || !r.competencia) return
      const key = `${r.nome_empreendimento}||${r.competencia}`
      if (!_latestSnap[key] || (r.snapshot_date ?? '') > (_latestSnap[key].snapshot_date ?? '')) {
        _latestSnap[key] = r
      }
    })
    const estrut = Object.values(_latestSnap)

    const toPct = (v) => {
      if (v == null || Number.isNaN(v)) return null
      return Math.abs(v) <= 1.5 ? v * 100 : v
    }
    const avg = (arr) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : null)
    const deltaPct = (a, b) => (a != null && b != null && b !== 0) ? ((a - b) / b) * 100 : null

    // Somas por competencia: inadimplência acumulada, mensal (R$) e vencimentos base (denominadores)
    const sumAcumPorComp    = {}
    const sumMesPorComp     = {}
    const sumVencPorComp    = {}  // vencimento_acumulado_base → denominador para % acumulada
    const sumVencMesPorComp = {}  // vencimento_mes_base       → denominador para % mensal
    estrut.forEach((r) => {
      if (!r.competencia) return
      const c = r.competencia
      sumAcumPorComp[c]    = (sumAcumPorComp[c]    ?? 0) + (r.inadimplencia_acumulada_valor ?? 0)
      sumMesPorComp[c]     = (sumMesPorComp[c]     ?? 0) + (r.inadimplencia_mes_valor       ?? 0)
      sumVencPorComp[c]    = (sumVencPorComp[c]    ?? 0) + (r.vencimento_acumulado_base     ?? 0)
      sumVencMesPorComp[c] = (sumVencMesPorComp[c] ?? 0) + (r.vencimento_mes_base           ?? 0)
    })

    // % ponderada por competencia: SUM(inadimplência) / SUM(vencimento base)
    const comps = Object.keys(sumAcumPorComp).sort()
    if (!comps.length) return baseMetricas

    const pctPond = (inadSum, vencSum) =>
      vencSum > 0 ? (inadSum / vencSum) * 100 : null

    const serie = comps.map((c) => ({
      comp:   c,
      val:    pctPond(sumAcumPorComp[c], sumVencPorComp[c]),
      valMes: pctPond(sumMesPorComp[c],  sumVencMesPorComp[c]),
    }))
    const ultE = serie[serie.length - 1]
    const penE = serie.length > 1 ? serie[serie.length - 2] : null
    const ymUlt     = (ultE.comp || '').slice(0, 7)
    const ymYoYEstr = ymUlt ? `${String(Number(ymUlt.slice(0, 4)) - 1)}-${ymUlt.slice(5, 7)}` : null
    const refYoYEstr = ymYoYEstr ? serie.find((s) => (s.comp || '').slice(0, 7) === ymYoYEstr) : null

    // % U12M portfolio: SUM(soma_inadimpl_*_u12m) / SUM(soma_venc_*_u12m) no último competencia
    // soma_* são janelas deslizantes de 12 meses pré-calculadas por empreendimento na tabela.
    // Auditável no Excel: =soma_inadimpl_acum_u12m / soma_venc_acum_u12m por empreendimento.
    const ultCompRows = estrut.filter((r) => r.competencia === ultE.comp)
    const ultComps12 = comps.slice(-12)

    const _sumAcum12Num = ultCompRows.reduce((s, r) => s + (r.soma_inadimpl_acum_u12m ?? 0), 0)
    const _sumAcum12Den = ultCompRows.reduce((s, r) => s + (r.soma_venc_acum_u12m    ?? 0), 0)
    const inadimplenciaU12mAcumulada = _sumAcum12Den > 0 ? (_sumAcum12Num / _sumAcum12Den) * 100 : null

    const _sumMes12Num = ultCompRows.reduce((s, r) => s + (r.soma_inadimpl_mes_u12m ?? 0), 0)
    const _sumMes12Den = ultCompRows.reduce((s, r) => s + (r.soma_venc_mes_u12m     ?? 0), 0)
    const inadimplenciaU12mMensal = _sumMes12Den > 0 ? (_sumMes12Num / _sumMes12Den) * 100 : null

    // U12M em R$: média das somas de inadimplência das últimas 12 competencias
    const inadimplenciaU12mAbsAcumulada = avg(
      ultComps12.map((c) => sumAcumPorComp[c]).filter((v) => v != null && v > 0)
    )
    const inadimplenciaU12mAbsMensal = avg(
      ultComps12.map((c) => sumMesPorComp[c]).filter((v) => v != null && v > 0)
    )

    // Para cada ano, usa apenas o último competencia disponível
    const anoLastComp = {}
    estrut.forEach((r) => {
      if (!r.competencia) return
      const ano = r.competencia.slice(0, 4)
      if (!anoLastComp[ano] || r.competencia > anoLastComp[ano]) anoLastComp[ano] = r.competencia
    })

    // porAno: % SUM/SUM do último competencia do ano + R$ abs
    const porAnoAtualizado = { ...baseMetricas.porAno }
    Object.entries(anoLastComp).forEach(([ano, lastComp]) => {
      if (!porAnoAtualizado[ano]) return
      const venc = sumVencPorComp[lastComp] ?? 0
      const mesCompVals = Object.entries(sumMesPorComp)
        .filter(([c]) => c.slice(0, 4) === ano)
        .map(([, v]) => v)
      const mesAbsAno = avg(mesCompVals.filter((v) => v != null && v > 0))
      porAnoAtualizado[ano] = {
        ...porAnoAtualizado[ano],
        mediaInadimpl:          pctPond(sumAcumPorComp[lastComp], sumVencPorComp[lastComp] ?? 0),
        mediaInadimplMensal:    pctPond(sumMesPorComp[lastComp],  sumVencMesPorComp[lastComp] ?? 0),
        mediaInadimplAbs:       sumAcumPorComp[lastComp] ?? null,
        mediaInadimplMensalAbs: mesAbsAno,
      }
    })

    return {
      ...baseMetricas,
      competenciaReferenciaDashboard:     ultE.comp ?? baseMetricas.competenciaReferenciaDashboard,
      competenciaFechamento:             ultE.comp ?? baseMetricas.competenciaFechamento,
      competenciaUltimoEstrutural:       ultE.comp ?? baseMetricas.competenciaUltimoEstrutural,
      inadimplenciaAcumulada:           ultE.val    ?? baseMetricas.inadimplenciaAcumulada,
      inadimplenciaMes:                 ultE.valMes ?? baseMetricas.inadimplenciaMes,
      inadimplenciaAbsolutaAcumulada:   sumAcumPorComp[ultE.comp] ?? baseMetricas.inadimplenciaAbsolutaAcumulada,
      inadimplenciaAbsolutaMensal:      sumMesPorComp[ultE.comp]  ?? null,
      inadimplenciaU12mAcumulada,
      inadimplenciaU12mMensal,
      inadimplenciaU12mAbsAcumulada,
      inadimplenciaU12mAbsMensal,
      deltaInadimplencia:               deltaPct(ultE.val,    penE?.val),
      yoyInadimplencia:                 deltaPct(ultE.val,    refYoYEstr?.val),
      deltaInadimplenciaMes:            deltaPct(ultE.valMes, penE?.valMes),
      yoyInadimplenciaMes:              deltaPct(ultE.valMes, refYoYEstr?.valMes),
      porAno: porAnoAtualizado,
    }
  }, [dadosPorMes, dadosEstruturais])

  // ── Dimensões ativas no dadosFiltrados — base para cruzar filtros na tabela analítica ──
  const dimensoesAtivas = useMemo(() => ({
    gestores:        [...new Set(dadosFiltrados.map(r => r.gestor).filter(Boolean))],
    clusters:        [...new Set(dadosFiltrados.map(r => r.cluster).filter(Boolean))],
    empreendimentos: [...new Set(dadosFiltrados.map(r => r.nome_empreendimento).filter(Boolean))],
    tipologias:      [...new Set(dadosFiltrados.map(r => r.tipologia).filter(Boolean))],
  }), [dadosFiltrados])

  return {
    dadosBrutos,
    dadosEstruturaisBrutos,
    dadosFiltrados,
    dadosPorMes,
    dadosPorMesTela,
    dadosEstatisticasFiltrados,
    dadosEstruturais,
    dimensoesAtivas,
    metricas,
    filtrosDisponiveis,
    filtros: {
      tipologias:      tipologiasSel,
      gestores:        gestoresSel,
      clusters:        clustersSel,
      empreendimentos: empreendimentosSel,
      periodos,
      customRange,
    },
    handlers,
    totalMeses: dadosPorMes.filter(m => m.tipo_registro === 'historico').length,
    loading,
    loadingEstruturais,
    carregarEstruturais,
    error,
  }
}
