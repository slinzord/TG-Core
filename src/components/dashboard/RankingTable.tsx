import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { empreendimentos, type Vertical, type Empreendimento } from "@/data/mockData";
import { ArrowUp, ArrowDown, Minus, TrendingUp, TrendingDown, ArrowRight, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const tierColors: Record<string, string> = {
  A: "bg-success/10 text-success border-success/20",
  B: "bg-primary/10 text-primary border-primary/20",
  C: "bg-warning/10 text-warning border-warning/20",
  D: "bg-destructive/10 text-destructive border-destructive/20",
};

const verticals: (Vertical | "Todas")[] = ["Todas", "Ativo de Renda", "Condomínio", "Incorporação", "Loteamento", "Multipropriedade"];

const RankingTable = () => {
  const [selectedVertical, setSelectedVertical] = useState<Vertical | "Todas">("Todas");
  const [sortBy, setSortBy] = useState<keyof Empreendimento>("inadimpMensal");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const filtered = selectedVertical === "Todas"
    ? empreendimentos
    : empreendimentos.filter(e => e.vertical === selectedVertical);

  const sorted = [...filtered].sort((a, b) => {
    const aVal = a[sortBy];
    const bVal = b[sortBy];
    if (typeof aVal === "number" && typeof bVal === "number") {
      return sortDir === "asc" ? aVal - bVal : bVal - aVal;
    }
    return 0;
  });

  const handleSort = (key: keyof Empreendimento) => {
    if (sortBy === key) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortBy(key); setSortDir("asc"); }
  };

  return (
    <Card className="border-none shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="text-sm font-bold text-foreground">Tabela Mensal Detalhada</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Fechamento: Jan/26 · {sorted.length} empreendimentos</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex flex-wrap gap-1.5">
              {verticals.map(v => (
                <button
                  key={v}
                  onClick={() => setSelectedVertical(v)}
                  className={cn(
                    "px-3 py-1 rounded-full text-[11px] font-medium transition-all",
                    selectedVertical === v
                      ? "bg-foreground text-background shadow-sm"
                      : "bg-muted text-muted-foreground hover:bg-accent"
                  )}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent border-b-2">
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground min-w-[180px]">Empreendimento</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground text-center">Vertical</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground text-center">Tier</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground text-center cursor-pointer hover:text-foreground transition-colors" onClick={() => handleSort("inadimpMensal")}>
                  Inadimpl. % {sortBy === "inadimpMensal" && (sortDir === "asc" ? "↑" : "↓")}
                </TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground text-center cursor-pointer hover:text-foreground transition-colors" onClick={() => handleSort("varMoM")}>
                  Var. MoM {sortBy === "varMoM" && (sortDir === "asc" ? "↑" : "↓")}
                </TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground text-center">U6M</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground text-center">Tendência</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground text-center">Mov.</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Gestor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((e) => (
                <TableRow key={e.id} className="hover:bg-muted/30 transition-colors">
                  <TableCell className="font-medium text-xs py-3.5">{e.nome}</TableCell>
                  <TableCell className="text-center">
                    <span className="text-[10px] text-muted-foreground">{e.vertical}</span>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="outline" className={cn("text-[10px] font-bold px-2 py-0 border", tierColors[e.tier])}>
                      {e.tier}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <span className={cn(
                      "font-mono text-xs font-bold",
                      e.inadimpMensal > 10 ? "text-destructive" : e.inadimpMensal > 7 ? "text-warning" : "text-foreground"
                    )}>
                      {e.inadimpMensal.toFixed(2)}%
                    </span>
                  </TableCell>
                  <TableCell className="text-center">
                    <span className={cn(
                      "font-mono text-xs font-semibold",
                      e.varMoM < 0 ? "text-success" : e.varMoM > 0 ? "text-destructive" : "text-muted-foreground"
                    )}>
                      {e.varMoM > 0 ? "+" : ""}{e.varMoM.toFixed(1)}pp
                    </span>
                  </TableCell>
                  <TableCell className="text-center">
                    <span className="font-mono text-xs text-muted-foreground">{e.u6m.toFixed(1)}%</span>
                  </TableCell>
                  <TableCell className="text-center">
                    {e.tendencia === "melhora" && <TrendingDown className="w-4 h-4 text-success mx-auto" />}
                    {e.tendencia === "piora" && <TrendingUp className="w-4 h-4 text-destructive mx-auto" />}
                    {e.tendencia === "estável" && <ArrowRight className="w-4 h-4 text-muted-foreground mx-auto" />}
                  </TableCell>
                  <TableCell className="text-center">
                    {e.movRank > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-success">
                        <ArrowUp className="w-3 h-3" />{e.movRank}
                      </span>
                    )}
                    {e.movRank < 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-destructive">
                        <ArrowDown className="w-3 h-3" />{Math.abs(e.movRank)}
                      </span>
                    )}
                    {e.movRank === 0 && <Minus className="w-3 h-3 text-muted-foreground mx-auto" />}
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-muted-foreground">{e.gestor}</span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
};

export default RankingTable;
