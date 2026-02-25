// src/components/DataTable.jsx
import { formatarMoeda, formatarData } from '../utils/dataUtils'

export function DataTable({ dados, ordenacao, onOrdenar }) {
  if (dados.length === 0) {
    return (
      <div style={{
        background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
        border: '1px solid #334155',
        borderRadius: '12px',
        padding: '60px 20px',
        textAlign: 'center'
      }}>
        <p style={{ color: '#64748b', fontSize: '18px', margin: 0 }}>
          📭 Nenhum registro encontrado
        </p>
      </div>
    )
  }

  const colunas = [
    { key: 'indicador', label: 'Indicador' },
    { key: 'categoria', label: 'Categoria' },
    { key: 'valor', label: 'Valor', formato: formatarMoeda },
    { key: 'data', label: 'Data', formato: formatarData }
  ]

  const renderIconeOrdenacao = (coluna) => {
    if (ordenacao.coluna !== coluna) {
      return <span style={{ opacity: 0.3 }}>⇅</span>
    }
    return ordenacao.direcao === 'asc' ? '↑' : '↓'
  }

  return (
    <div style={{
      background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
      border: '1px solid #334155',
      borderRadius: '12px',
      overflow: 'hidden'
    }}>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ 
          width: '100%', 
          borderCollapse: 'collapse'
        }}>
          <thead>
            <tr style={{ background: '#0f172a' }}>
              {colunas.map(col => (
                <th
                  key={col.key}
                  onClick={() => onOrdenar(col.key)}
                  style={{
                    padding: '16px 20px',
                    textAlign: 'left',
                    color: '#94a3b8',
                    fontSize: '12px',
                    fontWeight: '600',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    cursor: 'pointer',
                    userSelect: 'none',
                    borderBottom: '2px solid #334155',
                    transition: 'background 0.2s',
                    whiteSpace: 'nowrap'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = '#1e293b'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {col.label}
                    <span style={{ fontSize: '14px' }}>
                      {renderIconeOrdenacao(col.key)}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dados.map((item, index) => (
              <tr
                key={index}
                style={{
                  borderBottom: '1px solid #334155',
                  transition: 'background 0.2s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = '#1e293b'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              >
                {colunas.map(col => (
                  <td
                    key={col.key}
                    style={{
                      padding: '16px 20px',
                      color: '#e2e8f0',
                      fontSize: '14px'
                    }}
                  >
                    {col.formato 
                      ? col.formato(item[col.key])
                      : item[col.key] || '-'
                    }
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}