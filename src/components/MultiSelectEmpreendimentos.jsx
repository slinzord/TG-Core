// src/components/MultiSelectEmpreendimentos.jsx
import { useState, useEffect, useRef } from 'react'

function removerAcentos(texto) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function MultiSelectEmpreendimentos({ 
  selecionados,
  onChange,
  options,
  multiploAtivo,
  onToggleMultiplo
}) {
  const [inputValue, setInputValue] = useState('')
  const [filteredOptions, setFilteredOptions] = useState(options)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const wrapperRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    setFilteredOptions(options)
  }, [options])

  const handleInputChange = (e) => {
    const newValue = e.target.value
    setInputValue(newValue)
    
    if (!newValue.trim()) {
      setFilteredOptions(options)
      setShowSuggestions(true)
      setSelectedIndex(0)
      return
    }

    const normalizedInput = removerAcentos(newValue)
    const filtered = options.filter(option => 
      removerAcentos(option).includes(normalizedInput)
    )
    
    setFilteredOptions(filtered)
    setShowSuggestions(true)
    setSelectedIndex(0)
  }

  const handleKeyDown = (e) => {
    if (!showSuggestions || filteredOptions.length === 0) return

    switch(e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setSelectedIndex(prev => 
          prev < filteredOptions.length - 1 ? prev + 1 : prev
        )
        break
      case 'ArrowUp':
        e.preventDefault()
        setSelectedIndex(prev => prev > 0 ? prev - 1 : 0)
        break
      case 'Enter':
        e.preventDefault()
        if (filteredOptions[selectedIndex]) {
          handleSelectOption(filteredOptions[selectedIndex])
        }
        break
      case 'Escape':
        setShowSuggestions(false)
        break
    }
  }

  const handleSelectOption = (option) => {
    if (multiploAtivo) {
      // Modo múltiplo
      const novaSeleção = selecionados.includes(option)
        ? selecionados.filter(e => e !== option)
        : [...selecionados, option]
      onChange(novaSeleção)
      setInputValue('')
      setFilteredOptions(options)
      inputRef.current?.focus()
    } else {
      // Modo único
      onChange([option])
      setInputValue(option)
      setShowSuggestions(false)
    }
  }

  const handleRemoveTag = (option) => {
    const novaSeleção = selecionados.filter(e => e !== option)
    onChange(novaSeleção)
  }

  const handleFocus = () => {
    if (inputValue.trim()) {
      const normalizedInput = removerAcentos(inputValue)
      const filtered = options.filter(option => 
        removerAcentos(option).includes(normalizedInput)
      )
      setFilteredOptions(filtered)
    } else {
      setFilteredOptions(options)
    }
    setShowSuggestions(true)
    setSelectedIndex(0)
  }

  return (
    <div ref={wrapperRef} style={{ position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
        <label style={{
          color: '#1e3a5f',
          fontSize: '12px',
          fontWeight: '600',
          textTransform: 'uppercase',
          letterSpacing: '0.5px'
        }}>
          🏢 Empreendimento
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={multiploAtivo}
            onChange={(e) => {
              onToggleMultiplo(e.target.checked)
              if (!e.target.checked && selecionados.length > 1) {
                onChange([selecionados[0]])
              }
            }}
            style={{ cursor: 'pointer' }}
          />
          <span style={{ fontSize: '12px', color: '#64748b' }}>Múltiplos</span>
        </label>
      </div>

      {/* Tags dos selecionados (modo múltiplo) */}
      {multiploAtivo && selecionados.length > 0 && (
        <div style={{ 
          display: 'flex', 
          flexWrap: 'wrap', 
          gap: '6px', 
          marginBottom: '8px',
          padding: '8px',
          background: '#f8fafc',
          borderRadius: '6px'
        }}>
          {selecionados.map(emp => (
            <span
              key={emp}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 10px',
                background: '#1e3a5f',
                color: '#ffffff',
                borderRadius: '4px',
                fontSize: '12px',
                fontWeight: '500'
              }}
            >
              {emp}
              <button
                onClick={() => handleRemoveTag(emp)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#ffffff',
                  cursor: 'pointer',
                  fontSize: '14px',
                  padding: 0,
                  lineHeight: 1
                }}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      
      <input
        ref={inputRef}
        type="text"
        placeholder={multiploAtivo ? "Digite ou selecione..." : "Digite ou selecione..."}
        value={inputValue}
        onChange={handleInputChange}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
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
          maxHeight: '240px',
          overflowY: 'auto',
          boxShadow: '0 4px 12px rgba(0, 32, 85, 0.15)',
          zIndex: 1000
        }}>
          {filteredOptions.map((option, index) => {
            const isSelected = selecionados.includes(option)
            const isHighlighted = index === selectedIndex
            
            return (
              <div
                key={index}
                onClick={() => handleSelectOption(option)}
                style={{
                  padding: '12px 16px',
                  cursor: 'pointer',
                  borderBottom: index < filteredOptions.length - 1 ? '1px solid #E7E6E6' : 'none',
                  transition: 'background 0.2s',
                  color: '#1e3a5f',
                  fontSize: '14px',
                  background: isHighlighted ? '#f1f5f9' : isSelected ? '#E7E6E6' : '#ffffff',
                  fontWeight: isSelected ? '600' : '400',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
                onMouseEnter={(e) => {
                  if (!isHighlighted) {
                    e.currentTarget.style.background = '#f1f5f9'
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isHighlighted) {
                    e.currentTarget.style.background = isSelected ? '#E7E6E6' : '#ffffff'
                  }
                }}
              >
                <span>{option}</span>
                {isSelected && <span style={{ color: '#1e3a5f' }}>✓</span>}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
