// src/components/AutocompleteInput.jsx
import { useState, useEffect, useRef } from 'react'

/**
 * Remove acentos e normaliza texto para busca
 */
function removerAcentos(texto) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function AutocompleteInput({ 
  value, 
  onChange, 
  options, 
  placeholder,
  label,
  icon 
}) {
  const [inputValue, setInputValue] = useState('')
  const [filteredOptions, setFilteredOptions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const wrapperRef = useRef(null)

  // Fechar sugestões ao clicar fora
  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Atualizar inputValue quando value externo muda
  useEffect(() => {
    if (value === 'todos') {
      setInputValue('')
    } else if (value && value !== inputValue) {
      setInputValue(value)
    }
  }, [value])

  const handleInputChange = (e) => {
    const newValue = e.target.value
    setInputValue(newValue)
    
    if (!newValue.trim()) {
      onChange('todos')
      setFilteredOptions(options) // Mostrar todas as opções
      setShowSuggestions(true)
      return
    }

    // Filtrar opções ignorando acentos
    const normalizedInput = removerAcentos(newValue)
    const filtered = options.filter(option => 
      removerAcentos(option).includes(normalizedInput)
    )
    
    setFilteredOptions(filtered)
    setShowSuggestions(true)
    
    // Se tem match exato, selecionar
    const exactMatch = filtered.find(opt => 
      removerAcentos(opt) === normalizedInput
    )
    if (exactMatch) {
      onChange(exactMatch)
    } else {
      onChange('todos')
    }
  }

  const handleSelectOption = (option) => {
    setInputValue(option)
    onChange(option)
    setShowSuggestions(false)
  }

  const handleFocus = () => {
    // Ao focar, mostrar todas ou filtradas
    if (inputValue.trim()) {
      const normalizedInput = removerAcentos(inputValue)
      const filtered = options.filter(option => 
        removerAcentos(option).includes(normalizedInput)
      )
      setFilteredOptions(filtered)
    } else {
      setFilteredOptions(options) // Mostrar todas
    }
    setShowSuggestions(true)
  }

  return (
    <div ref={wrapperRef} style={{ position: 'relative' }}>
      <label style={{
        display: 'block',
        color: '#1e3a5f',
        fontSize: '12px',
        fontWeight: '600',
        marginBottom: '8px',
        textTransform: 'uppercase',
        letterSpacing: '0.5px'
      }}>
        {icon} {label}
      </label>
      
      <input
        type="text"
        placeholder={placeholder}
        value={inputValue}
        onChange={handleInputChange}
        onFocus={handleFocus}
        style={{
          width: '100%',
          padding: '12px 16px',
          background: '#ffffff',
          border: '2px solid #E7E6E6',
          borderRadius: '8px',
          color: '#1e3a5f',
          fontSize: '14px',
          outline: 'none',
          transition: 'all 0.2s',
          boxSizing: 'border-box'
        }}
        onMouseEnter={(e) => e.target.style.borderColor = '#1e3a5f'}
        onMouseLeave={(e) => {
          if (document.activeElement !== e.target) {
            e.target.style.borderColor = '#E7E6E6'
          }
        }}
      />

      {/* Lista de sugestões */}
      {showSuggestions && filteredOptions.length > 0 && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          background: '#ffffff',
          border: '2px solid #1e3a5f',
          borderRadius: '8px',
          marginTop: '4px',
          maxHeight: '200px',
          overflowY: 'auto',
          boxShadow: '0 4px 12px rgba(0, 32, 85, 0.15)',
          zIndex: 1000
        }}>
          {filteredOptions.map((option, index) => (
            <div
              key={index}
              onClick={() => handleSelectOption(option)}
              style={{
                padding: '12px 16px',
                cursor: 'pointer',
                borderBottom: index < filteredOptions.length - 1 ? '1px solid #E7E6E6' : 'none',
                transition: 'background 0.2s',
                color: '#1e3a5f',
                fontSize: '14px'
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = '#f1f5f9'}
              onMouseLeave={(e) => e.currentTarget.style.background = '#ffffff'}
            >
              {option}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
