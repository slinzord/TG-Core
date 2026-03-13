const BASE_URL = import.meta.env.VITE_API_URL || ''

export async function getFiltros() {
  const res = await fetch(`${BASE_URL}/api/dashboard/filtros`)
  if (!res.ok) throw new Error('Erro ao buscar filtros')
  return res.json()
}

export async function getDadosMensais(filtros = {}) {
  const params = new URLSearchParams()
  if (filtros.tipologia)      params.append('tipologia', filtros.tipologia)
  if (filtros.gestor)         params.append('gestor', filtros.gestor)
  if (filtros.empreendimento) params.append('empreendimento', filtros.empreendimento)

  const query = params.toString() ? `?${params.toString()}` : ''
  const res = await fetch(`${BASE_URL}/api/dashboard/mensal${query}`)
  if (!res.ok) throw new Error('Erro ao buscar dados mensais')
  return res.json()
}

export async function getEstatisticas() {
  const res = await fetch(`${BASE_URL}/api/dashboard/estatisticas`)
  if (!res.ok) throw new Error('Erro ao buscar estatísticas')
  return res.json()
}

export async function getEstruturalDesempenho() {
  const res = await fetch(`${BASE_URL}/api/dashboard/estrutural`)
  if (!res.ok) throw new Error('Erro ao buscar dados estruturais')
  return res.json()
}

export async function getAgingDetalhado(projectId, competencia) {
  const params = new URLSearchParams()
  if (projectId != null) params.append('project_id', projectId)
  if (competencia)       params.append('competencia', competencia)
  const query = params.toString() ? `?${params.toString()}` : ''
  const res = await fetch(`${BASE_URL}/api/dashboard/aging-detalhado${query}`)
  if (!res.ok) throw new Error('Erro ao buscar aging detalhado')
  return res.json()
}
