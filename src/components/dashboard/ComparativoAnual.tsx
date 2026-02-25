import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface YearData {
  year: string;
  boletadoMes: string;
  recebidoMes: string;
  inadimpl: string;
  eficiencia: string;
  eficienciaValue: number;
}

const years: YearData[] = [
  { year: "2023", boletadoMes: "R$7.3M", recebidoMes: "R$6.3M", inadimpl: "6.97%", eficiencia: "Efic. 63.81%", eficienciaValue: 63.81 },
  { year: "2024", boletadoMes: "R$4.8M", recebidoMes: "R$4.5M", inadimpl: "6.42%", eficiencia: "Efic. 79.32%", eficienciaValue: 79.32 },
  { year: "2025", boletadoMes: "R$5.7M", recebidoMes: "R$5.5M", inadimpl: "5.76%", eficiencia: "Efic. 81.13%", eficienciaValue: 81.13 },
  { year: "2026", boletadoMes: "R$14.5M", recebidoMes: "R$7.6M", inadimpl: "4.3%", eficiencia: "Efic. 81.25%", eficienciaValue: 81.25 },
];

const ComparativoAnual = () => {
  return (
    <Card className="border-none shadow-sm h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-bold text-foreground">Comparativo Anual</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {years.map((y) => (
          <div key={y.year} className="space-y-2 pb-3 border-b last:border-0 last:pb-0">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-foreground">{y.year}</span>
              <span className={cn(
                "text-[10px] font-bold px-2 py-0.5 rounded-full",
                y.eficienciaValue >= 80
                  ? "bg-success/10 text-success"
                  : y.eficienciaValue >= 70
                  ? "bg-warning/10 text-warning"
                  : "bg-destructive/10 text-destructive"
              )}>
                {y.eficiencia}
              </span>
            </div>
            {/* Progress bar */}
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  y.eficienciaValue >= 80 ? "bg-success" : y.eficienciaValue >= 70 ? "bg-warning" : "bg-destructive"
                )}
                style={{ width: `${y.eficienciaValue}%` }}
              />
            </div>
            <div className="flex gap-6 text-[10px]">
              <div>
                <span className="text-muted-foreground">Boletado/mês</span>
                <p className="font-mono font-bold text-foreground text-xs">{y.boletadoMes}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Recebido/mês</span>
                <p className="font-mono font-bold text-foreground text-xs">{y.recebidoMes}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Inadimpl.</span>
                <p className="font-mono font-bold text-foreground text-xs">{y.inadimpl}</p>
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
};

export default ComparativoAnual;
