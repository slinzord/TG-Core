// src/utils/tableUtils.js

/**
 * Ordena array de dados por coluna
 * @param {Array} dados - Dados a serem ordenados
 * @param {string} coluna - Nome da coluna
 * @param {string} direcao - 'asc' ou 'desc'
 */
export function ordenarDados(dados, coluna, direcao = 'asc') {
  return [...dados].sort((a, b) => {
    let valorA = a[coluna]
    let valorB = b[coluna]
    
    // Tratamento especial para números
    if (typeof valorA === 'number' && typeof valorB === 'number') {
      return direcao === 'asc' ? valorA - valorB : valorB - valorA
    }
    
    // Tratamento para strings
    valorA = String(valorA || '').toLowerCase()
    valorB = String(valorB || '').toLowerCase()
    
    if (valorA < valorB) return direcao === 'asc' ? -1 : 1
    if (valorA > valorB) return direcao === 'asc' ? 1 : -1
    return 0
  })
}

/**
 * Filtra dados por termo de busca em múltiplas colunas
 * @param {Array} dados - Dados a serem filtrados
 * @param {string} termo - Termo de busca
 * @param {Array} colunas - Colunas onde buscar
 */
export function filtrarDados(dados, termo, colunas = []) {
  const termoBusca = termo.toLowerCase().trim()
  
  if (!termoBusca) return dados
  
  return dados.filter(item => {
    return colunas.some(coluna => {
      const valor = String(item[coluna] || '').toLowerCase()
      return valor.includes(termoBusca)
    })
  })
}

/**
 * Agrupa dados por categoria
 * @param {Array} dados - Dados a serem agrupados
 * @param {string} categoriaKey - Nome da chave de categoria
 */
export function agruparPorCategoria(dados, categoriaKey = 'categoria') {
  const agrupado = {}
  
  dados.forEach(item => {
    const categoria = item[categoriaKey] || 'Sem Categoria'
    if (!agrupado[categoria]) {
      agrupado[categoria] = []
    }
    agrupado[categoria].push(item)
  })
  
  return agrupado
}

/**
 * Retorna dados da página atual
 * @param {Array} dados - Todos os dados
 * @param {number} paginaAtual - Página atual (1-indexed)
 * @param {number} itensPorPagina - Quantidade de itens por página
 */
export function paginarDados(dados, paginaAtual, itensPorPagina) {
  const inicio = (paginaAtual - 1) * itensPorPagina
  const fim = inicio + itensPorPagina
  return dados.slice(inicio, fim)
}

/**
 * Calcula informações de paginação
 */
export function calcularInfoPaginacao(totalItens, paginaAtual, itensPorPagina) {
  const totalPaginas = Math.ceil(totalItens / itensPorPagina)
  const inicio = (paginaAtual - 1) * itensPorPagina + 1
  const fim = Math.min(paginaAtual * itensPorPagina, totalItens)
  
  return {
    totalPaginas,
    inicio,
    fim,
    totalItens,
    temAnterior: paginaAtual > 1,
    temProxima: paginaAtual < totalPaginas
  }
}

/**
 * Pivota os dados: Datas nas linhas, Indicadores nas colunas
 * @param {Array} dados - Dados filtrados
 * @returns {Array} Dados pivotados
 */
export function pivotarDados(dados) {
  const pivot = {}
  
  dados.forEach(item => {
    const data = item.data || 'Sem Data'
    const indicador = item.indicador || 'Sem Indicador'
    const valor = item.valor || 0
    
    if (!pivot[data]) {
      pivot[data] = { data }
    }
    
    // Acumular valores por indicador
    if (!pivot[data][indicador]) {
      pivot[data][indicador] = 0
    }
    pivot[data][indicador] += valor
  })
  
  // Converter objeto em array e ordenar por data
  return Object.values(pivot).sort((a, b) => {
    if (a.data === 'Sem Data') return 1
    if (b.data === 'Sem Data') return -1
    return new Date(b.data) - new Date(a.data) // Mais recente primeiro
  })
}

/**
 * Obtém todos os indicadores únicos dos dados
 */
export function obterIndicadoresUnicos(dados) {
  const indicadores = new Set()
  dados.forEach(item => {
    if (item.indicador) {
      indicadores.add(item.indicador)
    }
  })
  return Array.from(indicadores).sort()
}
