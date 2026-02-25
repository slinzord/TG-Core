// src/utils/constants.js

// Configurações de paginação
export const ITENS_POR_PAGINA = 20

// Indicadores de status
export const INDICADORES = {
  VENCIDO: 'vencido',
  RECEBIDO: 'recebido total',
  A_VENCER: 'a vencer',
  INADIMPLENTE: 'inadimplente'
}

// Colunas disponíveis para busca
export const COLUNAS_BUSCA = ['indicador', 'categoria', 'data']

// Colunas da tabela
export const COLUNAS_TABELA = [
  { key: 'indicador', label: 'Indicador', ordenavel: true },
  { key: 'categoria', label: 'Categoria', ordenavel: true },
  { key: 'valor', label: 'Valor', ordenavel: true },
  { key: 'data', label: 'Data', ordenavel: true }
]

// Caminho do arquivo CSV
export const CSV_PATH = '/base_dashboard_completa_BR.csv'