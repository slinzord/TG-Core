// src/hooks/useTableState.js
import { useState, useMemo } from 'react'
import { ordenarDados, filtrarDados, agruparPorCategoria, paginarDados } from '../utils/tableUtils'

/**
 * Hook para gerenciar estado completo da tabela interativa
 * @param {Array} dadosOriginais - Dados brutos do CSV
 * @param {number} itensPorPagina - Quantidade de itens por página
 */
export function useTableState(dadosOriginais, itensPorPagina = 20) {
  const [termoBusca, setTermoBusca] = useState('')
  const [empreendimentosSelecionados, setEmpreendimentosSelecionados] = useState([])
  const [multiploAtivo, setMultiploAtivo] = useState(false)
  const [verticalFiltro, setVerticalFiltro] = useState('todas')
  const [ordenacao, setOrdenacao] = useState({ coluna: null, direcao: 'asc' })
  const [paginaAtual, setPaginaAtual] = useState(1)

  // Processar dados: filtrar → ordenar → paginar
  const dadosProcessados = useMemo(() => {
    let dados = [...dadosOriginais]

    // 1. Filtrar por vertical
    if (verticalFiltro !== 'todas') {
      dados = dados.filter(item => item.vertical === verticalFiltro)
    }

    // 2. Filtrar por empreendimentos selecionados
    if (empreendimentosSelecionados.length > 0) {
      dados = dados.filter(item => empreendimentosSelecionados.includes(item.empreendimento))
    }

    // 3. Filtrar por termo de busca
    if (termoBusca.trim()) {
      dados = filtrarDados(dados, termoBusca, ['indicador', 'empreendimento', 'vertical', 'data'])
    }

    // 4. Ordenar
    if (ordenacao.coluna) {
      dados = ordenarDados(dados, ordenacao.coluna, ordenacao.direcao)
    }

    return dados
  }, [dadosOriginais, termoBusca, empreendimentosSelecionados, verticalFiltro, ordenacao])

  // Paginar dados processados
  const dadosPaginados = useMemo(() => {
    return paginarDados(dadosProcessados, paginaAtual, itensPorPagina)
  }, [dadosProcessados, paginaAtual, itensPorPagina])

  // FILTROS DEPENDENTES: Empreendimentos disponíveis baseado na vertical selecionada
  const empreendimentosFiltrados = useMemo(() => {
    let dados = dadosOriginais
    
    if (verticalFiltro !== 'todas') {
      dados = dados.filter(item => item.vertical === verticalFiltro)
    }
    
    const emps = [...new Set(dados.map(item => item.empreendimento).filter(Boolean))]
    return emps.sort()
  }, [dadosOriginais, verticalFiltro])

  // FILTROS DEPENDENTES: Verticais disponíveis baseado nos empreendimentos selecionados
  const verticaisFiltradas = useMemo(() => {
    let dados = dadosOriginais
    
    if (empreendimentosSelecionados.length > 0) {
      dados = dados.filter(item => empreendimentosSelecionados.includes(item.empreendimento))
    }
    
    const verts = [...new Set(dados.map(item => item.vertical).filter(Boolean))]
    return verts.sort()
  }, [dadosOriginais, empreendimentosSelecionados])

  // Listas completas
  const empreendimentos = useMemo(() => {
    const emps = [...new Set(dadosOriginais.map(item => item.empreendimento).filter(Boolean))]
    return emps.sort()
  }, [dadosOriginais])

  const verticais = useMemo(() => {
    const verts = [...new Set(dadosOriginais.map(item => item.vertical).filter(Boolean))]
    return verts.sort()
  }, [dadosOriginais])

  const totalPaginas = Math.ceil(dadosProcessados.length / itensPorPagina)

  // Handlers
  const handleOrdenar = (coluna) => {
    setOrdenacao(prev => ({
      coluna,
      direcao: prev.coluna === coluna && prev.direcao === 'asc' ? 'desc' : 'asc'
    }))
    setPaginaAtual(1)
  }

  const handleBuscar = (termo) => {
    setTermoBusca(termo)
    setPaginaAtual(1)
  }

  const handleFiltrarEmpreendimentos = (empreendimentos) => {
    setEmpreendimentosSelecionados(empreendimentos)
    setPaginaAtual(1)
  }

  const handleToggleMultiplo = (ativo) => {
    setMultiploAtivo(ativo)
    if (!ativo && empreendimentosSelecionados.length > 1) {
      setEmpreendimentosSelecionados([empreendimentosSelecionados[0]])
    }
  }

  const handleFiltrarVertical = (vertical) => {
    setVerticalFiltro(vertical)
    setPaginaAtual(1)
    
    // Limpar empreendimentos incompatíveis
    if (vertical !== 'todas' && empreendimentosSelecionados.length > 0) {
      const empsCompativeis = dadosOriginais
        .filter(item => item.vertical === vertical)
        .map(item => item.empreendimento)
      
      const novaSelecao = empreendimentosSelecionados.filter(emp => 
        empsCompativeis.includes(emp)
      )
      
      if (novaSelecao.length !== empreendimentosSelecionados.length) {
        setEmpreendimentosSelecionados(novaSelecao)
      }
    }
  }

  const handleMudarPagina = (novaPagina) => {
    if (novaPagina >= 1 && novaPagina <= totalPaginas) {
      setPaginaAtual(novaPagina)
    }
  }

  const handleLimparFiltros = () => {
    setEmpreendimentosSelecionados([])
    setVerticalFiltro('todas')
    setTermoBusca('')
    setMultiploAtivo(false)
    setPaginaAtual(1)
  }

  return {
    // Dados
    dadosPaginados,
    dadosProcessados,
    totalItens: dadosProcessados.length,
    totalPaginas,
    
    // Estado
    termoBusca,
    empreendimentosSelecionados,
    empreendimentos,
    empreendimentosFiltrados,
    multiploAtivo,
    verticalFiltro,
    verticais,
    verticaisFiltradas,
    ordenacao,
    paginaAtual,
    itensPorPagina,
    
    // Handlers
    handleBuscar,
    handleFiltrarEmpreendimentos,
    handleToggleMultiplo,
    handleFiltrarVertical,
    handleOrdenar,
    handleMudarPagina,
    handleLimparFiltros
  }
}
