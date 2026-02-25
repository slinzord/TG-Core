import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { empreendimentos, type Vertical, type Empreendimento } from "@/data/mockData";
import { ArrowUp, ArrowDown, Minus, TrendingUp, TrendingDown, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

const tierColors: Record<string, string> = {
  A: "bg-success/15 text-success border-success/30",
  B: "bg-primary/15 text-primary border-primary/30",
  C: "bg-warning/15 text-warning border-warning/30",
  D: "bg-destructive/15 text-destructive border-destructive/30",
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
    if (sortBy === key) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortBy(key);
      setSortDir("asc");
    }
  };

  return (
    <Card className="border-none shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="text-sm font-bold text-foreground">Ranking de Inadimplência</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">{sorted.length} empreendimentos · Jan/26</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {verticals.map(v => (
              <button
                key={v}
                onClick={() => setSelectedVertical(v)}
                className={cn(
                  "px-3 py-1 rounded-full text-[11px] font-semibold transition-all",
                  selectedVertical === v
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-secondary text-muted-foreground hover:bg-accent"
                )}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="text-[10px] font-bold uppercase tracking-wider min-w-[180px]">Empreendimento</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-center">Vertical</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-center">Tier</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-center cursor-pointer hover:text-primary" onClick={() => handleSort("inadimpMensal")}>
                  % Inadimp {sortBy === "inadimpMensal" && (sortDir === "asc" ? "↑" : "↓")}
                </TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-center cursor-pointer hover:text-primary" onClick={() => handleSort("varMoM")}>
                  Var. MoM {sortBy === "varMoM" && (sortDir === "asc" ? "↑" : "↓")}
                </TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-center">U6M</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-center">Tendência</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-center">Mov.</TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider">Gestor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((e) => (
                <TableRow key={e.id} className="hover:bg-muted/30 transition-colors">
                  <TableCell className="font-medium text-xs py-3">{e.nome}</TableCell>
                  <TableCell className="text-center">
                    <span className="text-[10px] text-muted-foreground">{e.vertical}</span>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="outline" className={cn("text-[10px] font-bold px-2 py-0", tierColors[e.tier])}>
                      {e.tier}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <span className="font-mono text-xs font-bold">{e.inadimpMensal.toFixed(1)}%</span>
                  </TableCell>
                  <TableCell className="text-center">
                    <span className={cn(
                      "font-mono text-xs font-bold",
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
