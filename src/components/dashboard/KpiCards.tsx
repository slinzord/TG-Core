import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, ArrowRight, Award, AlertTriangle, BarChart3, Layers, Activity } from "lucide-react";
import { empreendimentos } from "@/data/mockData";
import { useMemo } from "react";

interface KpiCardProps {
  title: string;
  children: React.ReactNode;
  borderColor: string;
  icon: React.ElementType;
}

const KpiCard = ({ title, children, borderColor, icon: Icon }: KpiCardProps) => (
  <Card className="relative overflow-hidden border-none shadow-sm hover:shadow-md transition-shadow">
    <div className={cn("absolute left-0 top-0 bottom-0 w-1 rounded-l-lg", borderColor)} />
    <div className="p-5 pl-6 flex items-start justify-between">
      <div className="space-y-1.5 flex-1 min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{title}</p>
        {children}
      </div>
      <div className="p-2 rounded-lg bg-muted flex-shrink-0 ml-3">
        <Icon className="w-5 h-5 text-muted-foreground" />
      </div>
    </div>
  </Card>
);

const KpiCards = () => {
  const stats = useMemo(() => {
    const data = empreendimentos;
    const total = data.length;

    // Inadimplência média
    const inadimpMedia = data.reduce((acc, e) => acc + e.inadimpMensal, 0) / total;

    // Melhor / Pior
    const sorted = [...data].sort((a, b) => a.inadimpMensal - b.inadimpMensal);
    const melhor = sorted[0];
    const pior = sorted[sorted.length - 1];

    // Tendência
    const melhora = data.filter(e => e.tendencia === "melhora").length;
    const piora = data.filter(e => e.tendencia === "piora").length;
    const estavel = data.filter(e => e.tendencia === "estável").length;

    // Var MoM média
    const varMomMedia = data.reduce((acc, e) => acc + e.varMoM, 0) / total;

    // Tier distribution
    const tiers = { A: 0, B: 0, C: 0, D: 0 };
    data.forEach(e => tiers[e.tier]++);

    return { inadimpMedia, melhor, pior, melhora, piora, estavel, varMomMedia, tiers, total };
  }, []);

  const tierColors: Record<string, string> = {
    A: "text-success",
    B: "text-primary",
    C: "text-warning",
    D: "text-destructive",
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
      {/* Inadimplência Média */}
      <KpiCard title="Inadimplência Média" borderColor="bg-warning" icon={AlertTriangle}>
        <p className="text-2xl font-black tracking-tight text-foreground font-mono">
          {stats.inadimpMedia.toFixed(2)}%
        </p>
        <p className="text-[11px] text-muted-foreground">
          {stats.total} empreendimentos
        </p>
      </KpiCard>

      {/* Melhor Empreendimento */}
      <KpiCard title="Melhor Empreendimento" borderColor="bg-success" icon={Award}>
        <p className="text-lg font-black tracking-tight text-success font-mono">
          {stats.melhor.inadimpMensal.toFixed(2)}%
        </p>
        <p className="text-[11px] text-foreground font-medium truncate">{stats.melhor.nome}</p>
        <p className="text-[10px] text-muted-foreground">{stats.melhor.vertical}</p>
      </KpiCard>

      {/* Pior Empreendimento */}
      <KpiCard title="Pior Empreendimento" borderColor="bg-destructive" icon={TrendingUp}>
        <p className="text-lg font-black tracking-tight text-destructive font-mono">
          {stats.pior.inadimpMensal.toFixed(2)}%
        </p>
        <p className="text-[11px] text-foreground font-medium truncate">{stats.pior.nome}</p>
        <p className="text-[10px] text-muted-foreground">{stats.pior.vertical}</p>
      </KpiCard>

      {/* Tendência */}
      <KpiCard title="Tendência Geral" borderColor="bg-primary" icon={Activity}>
        <div className="flex items-center gap-3 mt-1">
          <div className="flex items-center gap-1">
            <TrendingDown className="w-3.5 h-3.5 text-success" />
            <span className="font-mono text-sm font-bold text-success">{stats.melhora}</span>
          </div>
          <div className="flex items-center gap-1">
            <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="font-mono text-sm font-bold text-muted-foreground">{stats.estavel}</span>
          </div>
          <div className="flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-destructive" />
            <span className="font-mono text-sm font-bold text-destructive">{stats.piora}</span>
          </div>
        </div>
        <p className="text-[10px] text-muted-foreground mt-1">
          Var. MoM média: <span className={cn("font-mono font-bold", stats.varMomMedia < 0 ? "text-success" : "text-destructive")}>
            {stats.varMomMedia > 0 ? "+" : ""}{stats.varMomMedia.toFixed(2)}pp
          </span>
        </p>
      </KpiCard>

      {/* Tier Distribution */}
      <KpiCard title="Distribuição por Tier" borderColor="bg-teal" icon={Layers}>
        <div className="flex items-end gap-2 mt-1">
          {(["A", "B", "C", "D"] as const).map(tier => (
            <div key={tier} className="text-center">
              <span className={cn("font-mono text-lg font-black", tierColors[tier])}>
                {stats.tiers[tier]}
              </span>
              <p className={cn("text-[10px] font-bold", tierColors[tier])}>{tier}</p>
            </div>
          ))}
        </div>
        <div className="flex gap-0.5 mt-2 h-1.5 rounded-full overflow-hidden">
          {(["A", "B", "C", "D"] as const).map(tier => (
            <div
              key={tier}
              className={cn(
                "h-full transition-all",
                tier === "A" ? "bg-success" : tier === "B" ? "bg-primary" : tier === "C" ? "bg-warning" : "bg-destructive"
              )}
              style={{ width: `${(stats.tiers[tier] / stats.total) * 100}%` }}
            />
          ))}
        </div>
      </KpiCard>
    </div>
  );
};

export default KpiCards;
