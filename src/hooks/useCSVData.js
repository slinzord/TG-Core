// src/hooks/useCSVData.js
import { useState, useEffect } from 'react'
import Papa from 'papaparse'

/**
 * Hook customizado para carregar e parsear arquivo CSV
 * @param {string} filePath - Caminho do arquivo CSV
 * @returns {Object} { dados, loading, error }
 */
export function useCSVData(filePath) {
  const [dados, setDados] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    setLoading(true)
    setError(null)

    fetch(filePath)
      .then(response => {
        if (!response.ok) {
          throw new Error(`Erro ao carregar arquivo: ${response.status}`)
        }
        return response.text()
      })
      .then(text => {
        const result = Papa.parse(text, {
          header: true,
          delimiter: ';',
          skipEmptyLines: true,
          transformHeader: (header) => header.trim().toLowerCase()
        })

        if (result.errors.length > 0) {
          console.warn('Avisos ao parsear CSV:', result.errors)
        }

        // Tratar dados: converter valores numéricos
        const dadosTratados = result.data
          .filter(item => item.indicador && item.valor) // Remove linhas vazias
          .map(item => ({
            ...item,
            valor: parseFloat(String(item.valor).replace(',', '.')) || 0,
            data: item.data || null,
            empreendimento: item.empreendimento || 'Sem Empreendimento',
            vertical: item.vertical || 'Sem Vertical'
          }))

        setDados(dadosTratados)
        setLoading(false)
      })
      .catch(err => {
        console.error('Erro ao carregar CSV:', err)
        setError(err.message)
        setLoading(false)
      })
  }, [filePath])

  return { dados, loading, error }
}
