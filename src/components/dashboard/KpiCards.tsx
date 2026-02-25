import { TrendingDown, TrendingUp, AlertTriangle, Building2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface KpiCardProps {
  title: string;
  value: string;
  subtitle: string;
  trend?: { value: string; positive: boolean };
  icon: React.ElementType;
  accent?: "primary" | "success" | "warning" | "destructive";
}

const accentMap = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  destructive: "bg-destructive/10 text-destructive",
};

const KpiCard = ({ title, value, subtitle, trend, icon: Icon, accent = "primary" }: KpiCardProps) => (
  <Card className="p-5 border-none shadow-sm hover:shadow-md transition-shadow">
    <div className="flex items-start justify-between">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
        <p className="text-2xl font-black tracking-tight text-foreground">{value}</p>
        <div className="flex items-center gap-2">
          {trend && (
            <span className={cn(
              "inline-flex items-center gap-1 text-xs font-bold px-1.5 py-0.5 rounded",
              trend.positive ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
            )}>
              {trend.positive ? <TrendingDown className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
              {trend.value}
            </span>
          )}
          <span className="text-[11px] text-muted-foreground">{subtitle}</span>
        </div>
      </div>
      <div className={cn("p-2.5 rounded-xl", accentMap[accent])}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  </Card>
);

const KpiCards = () => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      <KpiCard
        title="Inadimplência Geral"
        value="9,4%"
        subtitle="vs 10,2% mês anterior"
        trend={{ value: "-0,8pp", positive: true }}
        icon={AlertTriangle}
        accent="warning"
      />
      <KpiCard
        title="Empreendimentos"
        value="70"
        subtitle="em 5 verticais"
        icon={Building2}
        accent="primary"
      />
      <KpiCard
        title="Melhor Vertical"
        value="6,3%"
        subtitle="Ativo de Renda"
        trend={{ value: "-0,8pp", positive: true }}
        icon={TrendingDown}
        accent="success"
      />
      <KpiCard
        title="Pior Vertical"
        value="18,7%"
        subtitle="Multipropriedade"
        trend={{ value: "+1,2pp", positive: false }}
        icon={TrendingUp}
        accent="destructive"
      />
    </div>
  );
};

export default KpiCards;
