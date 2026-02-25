// src/components/Pagination.jsx
import { calcularInfoPaginacao } from '../utils/tableUtils'

export function Pagination({ 
  totalItens, 
  paginaAtual, 
  itensPorPagina, 
  onMudarPagina 
}) {
  const info = calcularInfoPaginacao(totalItens, paginaAtual, itensPorPagina)

  if (totalItens === 0) return null

  const BotaoPagina = ({ children, onClick, ativo = false, desabilitado = false }) => (
    <button
      onClick={onClick}
      disabled={desabilitado}
      style={{
        padding: '10px 16px',
        background: ativo ? '#1e3a5f' : desabilitado ? '#f1f5f9' : '#ffffff',
        border: `2px solid ${ativo ? '#1e3a5f' : '#E7E6E6'}`,
        borderRadius: '8px',
        color: ativo ? '#ffffff' : desabilitado ? '#cbd5e1' : '#1e3a5f',
        fontSize: '14px',
        fontWeight: '600',
        cursor: desabilitado ? 'not-allowed' : 'pointer',
        transition: 'all 0.2s',
        minWidth: '40px'
      }}
      onMouseEnter={(e) => {
        if (!desabilitado && !ativo) {
          e.currentTarget.style.background = '#f1f5f9'
          e.currentTarget.style.borderColor = '#1e3a5f'
        }
      }}
      onMouseLeave={(e) => {
        if (!desabilitado && !ativo) {
          e.currentTarget.style.background = '#ffffff'
          e.currentTarget.style.borderColor = '#E7E6E6'
        }
      }}
    >
      {children}
    </button>
  )

  // Gerar array de páginas para exibir
  const gerarPaginas = () => {
    const paginas = []
    const maxPaginas = 5 // Número máximo de botões de página a exibir

    let inicio = Math.max(1, paginaAtual - Math.floor(maxPaginas / 2))
    let fim = Math.min(info.totalPaginas, inicio + maxPaginas - 1)

    if (fim - inicio < maxPaginas - 1) {
      inicio = Math.max(1, fim - maxPaginas + 1)
    }

    for (let i = inicio; i <= fim; i++) {
      paginas.push(i)
    }

    return paginas
  }

  return (
    <div style={{
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: '20px',
      marginTop: '20px',
      padding: '20px',
      background: '#ffffff',
      border: '2px solid #1e3a5f',
      borderRadius: '12px',
      boxShadow: '0 2px 8px rgba(0, 32, 85, 0.1)'
    }}>
      {/* Informações */}
      <div style={{ 
        color: '#64748b', 
        fontSize: '14px' 
      }}>
        Mostrando <strong style={{ color: '#1e3a5f' }}>{info.inicio}</strong> a{' '}
        <strong style={{ color: '#1e3a5f' }}>{info.fim}</strong> de{' '}
        <strong style={{ color: '#1e3a5f' }}>{info.totalItens}</strong> registros
      </div>

      {/* Controles de Navegação */}
      <div style={{ 
        display: 'flex', 
        gap: '8px',
        flexWrap: 'wrap'
      }}>
        {/* Primeira Página */}
        <BotaoPagina
          onClick={() => onMudarPagina(1)}
          desabilitado={!info.temAnterior}
        >
          ⏮
        </BotaoPagina>

        {/* Página Anterior */}
        <BotaoPagina
          onClick={() => onMudarPagina(paginaAtual - 1)}
          desabilitado={!info.temAnterior}
        >
          ◀
        </BotaoPagina>

        {/* Páginas Numeradas */}
        {gerarPaginas().map(numPagina => (
          <BotaoPagina
            key={numPagina}
            onClick={() => onMudarPagina(numPagina)}
            ativo={numPagina === paginaAtual}
          >
            {numPagina}
          </BotaoPagina>
        ))}

        {/* Próxima Página */}
        <BotaoPagina
          onClick={() => onMudarPagina(paginaAtual + 1)}
          desabilitado={!info.temProxima}
        >
          ▶
        </BotaoPagina>

        {/* Última Página */}
        <BotaoPagina
          onClick={() => onMudarPagina(info.totalPaginas)}
          desabilitado={!info.temProxima}
        >
          ⏭
        </BotaoPagina>
      </div>
    </div>
  )
}
