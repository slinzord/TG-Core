import * as React from "react"
import { Check, ChevronsUpDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export function DropdownFilter({ label, selecionados, onToggle, opcoes, comBusca = false }) {
  const [open, setOpen] = React.useState(false)
  const [multi, setMulti] = React.useState(false)
  const commandRef = React.useRef(null)
  const inputRef = React.useRef(null)
  const contentRef = React.useRef(null)
  const forceMultiRef = React.useRef(false)

  React.useEffect(() => {
    if (!open) return
    const t = setTimeout(() => {
      if (comBusca) {
        inputRef.current?.focus?.()
      } else {
        commandRef.current?.focus?.()
      }
    }, 0)
    return () => clearTimeout(t)
  }, [open, comBusca])

  const temSelecao = selecionados.length > 0
  const texto = temSelecao
    ? (selecionados.length === 1 ? selecionados[0] : `${selecionados.length} selecionados`)
    : 'Todos'

  const selecionarOpcaoAtiva = React.useCallback(() => {
    const root = contentRef.current
    if (!root) return false
    const activeItem = root.querySelector('[cmdk-item][aria-selected="true"]')
    if (!activeItem) return false
    activeItem.click()
    return true
  }, [])

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between items-center px-1">
        <span className="text-slate-800 text-[11px] font-bold uppercase tracking-[0.5px]">
          {label}
        </span>
        <label
          onClick={e => e.stopPropagation()}
          className="flex items-center gap-1 cursor-pointer select-none"
        >
          <input
            type="checkbox"
            checked={multi}
            onChange={e => { e.stopPropagation(); setMulti(m => !m) }}
            className="w-[13px] h-[13px] cursor-pointer accent-slate-800 rounded-sm"
          />
          <span className="text-slate-800 text-[9px] font-bold tracking-[0.4px]">
            Vários
          </span>
        </label>
      </div>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            onKeyDown={e => {
              if (!e.altKey) return
              if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
              e.preventDefault()
              setOpen(true)
            }}
            className={cn(
              "w-full justify-between px-3 py-2 h-auto text-[13px] font-normal bg-white",
              temSelecao ? "border-slate-800 text-slate-800 font-semibold" : "text-slate-400"
            )}
          >
            <span className="truncate">{texto}</span>
            <ChevronsUpDown className="ml-2 h-3 w-3 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          ref={contentRef}
          data-filter-dropdown
          className="w-[200px] p-0 bg-white"
          align="start"
          side="bottom"
          onMouseLeave={() => setOpen(false)}
        >
          <Command
            ref={commandRef}
            filter={() => 1}
            onKeyDown={e => {
              if (!multi) return;
              if (e.code === 'Space' || e.key === ' ') {
                e.preventDefault();
                selecionarOpcaoAtiva();
              }
              if (e.code === 'Enter' || e.key === 'Enter') {
                e.preventDefault();
                selecionarOpcaoAtiva();
                setOpen(false);
              }
            }}
          >
            {comBusca && <CommandInput ref={inputRef} placeholder="Buscar..." />}
            <CommandList>
              <CommandEmpty>Sem opções.</CommandEmpty>
              <CommandGroup>
                <CommandItem
                  value="todos_option"
                  onSelect={() => {
                    onToggle(null, false)
                    setOpen(false)
                  }}
                  className={cn(
                    "cursor-pointer hover:bg-slate-200 hover:text-slate-900 aria-selected:bg-slate-100 aria-selected:text-slate-900",
                    !temSelecao && "bg-blue-50 text-blue-700 font-semibold data-[selected=true]:aria-selected:bg-blue-100",
                    "data-[disabled]:pointer-events-auto data-[disabled]:opacity-100"
                  )}
                  data-selected={!temSelecao}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      !temSelecao ? "opacity-100" : "opacity-0"
                    )}
                  />
                  Todos
                </CommandItem>
                {opcoes.map((op) => {
                   const isSelected = selecionados.includes(op)
                   return (
                    <CommandItem
                      key={op}
                      value={op}
                      onMouseDown={(e) => {
                        forceMultiRef.current = e.ctrlKey || e.metaKey
                      }}
                      onSelect={() => {
                        const shouldForceMulti = forceMultiRef.current
                        const effectiveMulti = multi || shouldForceMulti
                        if (shouldForceMulti && !multi) setMulti(true)
                        onToggle(op, effectiveMulti)
                        if (!effectiveMulti) setOpen(false)
                        forceMultiRef.current = false
                      }}
                      className={cn(
                        "cursor-pointer hover:bg-slate-200 hover:text-slate-900 aria-selected:bg-slate-100 aria-selected:text-slate-900",
                        isSelected && "bg-blue-50 text-blue-700 font-semibold data-[selected=true]:aria-selected:bg-blue-100",
                        "data-[disabled]:pointer-events-auto data-[disabled]:opacity-100"
                      )}
                      data-selected={isSelected}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          isSelected ? "opacity-100" : "opacity-0"
                        )}
                      />
                      {op}
                    </CommandItem>
                  )
                })}
              </CommandGroup>
              </CommandList>
            </Command>
        </PopoverContent>
      </Popover>
    </div>
  )
}
