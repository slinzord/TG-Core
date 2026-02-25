// src/utils/dataUtils.js

/**
 * Calcula o total de valores vencidos
 */
export function calcularTotalVencido(dados) {
  return dados
    .filter(item => item.indicador === 'vencido')
    .reduce((acc, item) => acc + (item.valor || 0), 0)
}

/**
 * Calcula MÉDIA do vencimento mensal (não total)
 */
export function calcularMediaVencidoMensal(dados) {
  const valores = dados
    .filter(item => {
      const ind = (item.indicador || '').toLowerCase()
      return ind === 'vencido' || ind === 'vencimento mes' || ind === 'vencimento mês'
    })
  
  if (valores.length === 0) return 0
  
  const soma = valores.reduce((acc, item) => acc + (item.valor || 0), 0)
  return soma / valores.length
}

/**
 * Calcula o total de valores recebidos
 */
export function calcularTotalRecebido(dados) {
  return dados
    .filter(item => item.indicador === 'recebido total')
    .reduce((acc, item) => acc + (item.valor || 0), 0)
}

/**
 * Calcula MÉDIA do recebido mensal (não total)
 */
export function calcularMediaRecebidoMensal(dados) {
  const valores = dados
    .filter(item => {
      const ind = (item.indicador || '').toLowerCase()
      return ind === 'recebido total' || ind === 'recebido total mes' || ind === 'recebido total mês'
    })
  
  if (valores.length === 0) return 0
  
  const soma = valores.reduce((acc, item) => acc + (item.valor || 0), 0)
  return soma / valores.length
}

/**
 * Calcula a taxa de conversão (recebido / vencido)
 */
export function calcularConversao(dados) {
  const vencido = calcularTotalVencido(dados)
  const recebido = calcularTotalRecebido(dados)
  
  if (vencido === 0) return 0
  return (recebido / vencido) * 100
}

/**
 * Calcula inadimplência acumulada (em %)
 */
export function calcularInadimplenciaAcumulada(dados) {
  const inadimplencia = dados
    .filter(item => {
      const ind = (item.indicador || '').toLowerCase()
      return ind === 'inadimplencia acumulada' || ind === 'inadimplência acumulada' || ind === '% inadimplencia acumulada'
    })
    .reduce((acc, item) => acc + (item.valor || 0), 0)
  
  return inadimplencia // Já está em %
}

/**
 * Calcula inadimplência acumulada do ÚLTIMO MÊS da amostra (em %)
 */
export function calcularInadimplenciaUltimoMes(dados) {
  // Filtrar dados de inadimplência acumulada
  const dadosInadimp = dados
    .filter(item => {
      const ind = (item.indicador || '').toLowerCase()
      return ind === 'inadimplencia acumulada' || ind === 'inadimplência acumulada' || ind === '% inadimplencia acumulada'
    })
    .filter(item => item.data) // Apenas com data válida
  
  if (dadosInadimp.length === 0) return 0
  
  // Ordenar por data (mais recente primeiro)
  dadosInadimp.sort((a, b) => new Date(b.data) - new Date(a.data))
  
  // Retornar o valor do mês mais recente
  return dadosInadimp[0]?.valor || 0
}

/**
 * Calcula média da inadimplência mensal (em %)
 */
export function calcularMediaInadimplenciaMensal(dados) {
  const valores = dados
    .filter(item => {
      const ind = (item.indicador || '').toLowerCase()
      return ind === 'inadimplencia' || 
             ind === 'inadimplência' ||
             ind === '% inadimplencia' ||
             ind === '% inadimplência' ||
             ind === 'inadimplencia mes' ||
             ind === 'inadimplência mês'
    })
    .map(item => item.valor || 0)
  
  if (valores.length === 0) return 0
  
  const soma = valores.reduce((acc, val) => acc + val, 0)
  return soma / valores.length // Retorna %
}

/**
 * Formata valor monetário para Real Brasileiro (sem centavos, estilo Excel)
 */
export function formatarMoeda(valor) {
  if (!valor || valor === 0) return '-'
  
  return new Intl.NumberFormat('pt-BR', {
    style: 'decimal',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(valor)
}

/**
 * Formata percentual (com 2 casas decimais)
 */
export function formatarPercentual(valor) {
  if (valor === null || valor === undefined || isNaN(valor)) return '-'
  return `${valor.toFixed(2)}%`
}

/**
 * Formata data no padrão mês/ano (jan25, fev25, etc)
 */
export function formatarData(dataString) {
  if (!dataString || dataString === 'Sem Data') return '-'
  
  try {
    // Garantir que a data seja parseada corretamente
    let data
    if (dataString.includes('/')) {
      // Formato DD/MM/YYYY ou MM/YYYY
      const partes = dataString.split('/')
      if (partes.length === 3) {
        data = new Date(partes[2], partes[1] - 1, partes[0])
      } else if (partes.length === 2) {
        data = new Date(partes[1], partes[0] - 1, 1)
      }
    } else {
      // Parseia como data LOCAL para evitar shift de fuso (UTC-3 deslocaria 1 dia)
      const parts = dataString.split(/[-T]/)
      data = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]) || 1)
    }
    
    const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
    const mes = meses[data.getMonth()]
    const ano = String(data.getFullYear()).slice(-2)
    return `${mes}/${ano}`
  } catch {
    return dataString
  }
}

/**
 * Agrupa dados por indicador e retorna resumo
 */
export function agruparPorIndicador(dados) {
  const agrupado = {}
  
  dados.forEach(item => {
    const indicador = item.indicador
    if (!agrupado[indicador]) {
      agrupado[indicador] = {
        indicador,
        total: 0,
        quantidade: 0
      }
    }
    agrupado[indicador].total += item.valor || 0
    agrupado[indicador].quantidade += 1
  })
  
  return Object.values(agrupado)
}
