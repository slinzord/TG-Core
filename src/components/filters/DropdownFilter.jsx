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
              const items = Array.from(document.querySelectorAll('[role="option"]'));
              const active = document.activeElement;
              if (!items.includes(active)) return;
              if (e.code === 'Space' || e.key === ' ') {
                e.preventDefault();
                active.click(); // marca/desmarca
              }
              if (e.code === 'Enter' || e.key === 'Enter') {
                e.preventDefault();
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
                    "cursor-pointer",
                    !temSelecao && "bg-accent text-accent-foreground font-medium",
                    "data-[disabled]:pointer-events-auto data-[disabled]:opacity-100"
                  )}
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
                      onSelect={() => {
                        onToggle(op, multi)
                        if (!multi) setOpen(false)
                      }}
                      className={cn(
                        "cursor-pointer",
                        isSelected && "font-medium",
                        "data-[disabled]:pointer-events-auto data-[disabled]:opacity-100"
                      )}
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
