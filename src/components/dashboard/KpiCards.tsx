import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, AlertTriangle, Target, Banknote, Receipt } from "lucide-react";

interface KpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  trend?: { label: string; positive: boolean };
  icon: React.ElementType;
  borderColor: string;
}

const KpiCard = ({ title, value, subtitle, trend, icon: Icon, borderColor }: KpiCardProps) => (
  <Card className={cn("relative overflow-hidden border-none shadow-sm hover:shadow-md transition-shadow")}>
    <div className={cn("absolute left-0 top-0 bottom-0 w-1 rounded-l-lg", borderColor)} />
    <div className="p-5 pl-6 flex items-start justify-between">
      <div className="space-y-1.5">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{title}</p>
        <p className="text-2xl font-black tracking-tight text-foreground font-mono">{value}</p>
        {subtitle && <p className="text-[11px] text-muted-foreground font-mono">{subtitle}</p>}
        {trend && (
          <div className="flex items-center gap-1.5 mt-1">
            {trend.positive ? (
              <TrendingUp className="w-3 h-3 text-success" />
            ) : (
              <TrendingDown className="w-3 h-3 text-destructive" />
            )}
            <span className={cn("text-[10px] font-semibold", trend.positive ? "text-success" : "text-destructive")}>
              {trend.label}
            </span>
          </div>
        )}
      </div>
      <div className="p-2 rounded-lg bg-muted">
        <Icon className="w-5 h-5 text-muted-foreground" />
      </div>
    </div>
  </Card>
);

const KpiCards = () => {
  return (
    <>
      {/* Row 1: 4 KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="Vencido Acumulado"
          value="R$ 921.4M"
          subtitle="R$ 921.392.173,00"
          icon={Receipt}
          borderColor="bg-primary"
        />
        <KpiCard
          title="Recebido Acumulado"
          value="R$ 926.2M"
          subtitle="R$ 926.157.593,00"
          trend={{ label: "↑ vs vencido", positive: true }}
          icon={TrendingUp}
          borderColor="bg-success"
        />
        <KpiCard
          title="Inadimplência Acumulada"
          value="4.30%"
          subtitle="Meta: < 5%"
          icon={AlertTriangle}
          borderColor="bg-warning"
        />
        <KpiCard
          title="Eficiência de Cobrança"
          value="81.25%"
          subtitle="Meta: > 85%"
          icon={Target}
          borderColor="bg-destructive"
        />
      </div>

      {/* Row 2: 2 wider KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        <KpiCard
          title="A Boletar Futuro"
          value="R$ 893.1M"
          subtitle="R$ 893.186.099,00"
          icon={Banknote}
          borderColor="bg-primary"
        />
        <KpiCard
          title="Total Acumulado"
          value="R$ 1.4B"
          subtitle="R$ 1.361.369.117,00"
          icon={Banknote}
          borderColor="bg-teal"
        />
      </div>
    </>
  );
};

export default KpiCards;
