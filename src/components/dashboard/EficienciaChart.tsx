import { Area, AreaChart, CartesianGrid, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const data = [
  { mes: "Fev/23", eficiencia: 62, inadimplencia: 40 },
  { mes: "Mai/23", eficiencia: 54, inadimplencia: 36 },
  { mes: "Ago/23", eficiencia: 80, inadimplencia: 33 },
  { mes: "Nov/23", eficiencia: 40, inadimplencia: 52 },
  { mes: "Fev/24", eficiencia: 90, inadimplencia: 28 },
  { mes: "Mai/24", eficiencia: 70, inadimplencia: 35 },
  { mes: "Ago/24", eficiencia: 95, inadimplencia: 22 },
  { mes: "Nov/24", eficiencia: 60, inadimplencia: 45 },
  { mes: "Fev/25", eficiencia: 85, inadimplencia: 18 },
  { mes: "Mai/25", eficiencia: 78, inadimplencia: 20 },
  { mes: "Ago/25", eficiencia: 82, inadimplencia: 15 },
  { mes: "Nov/25", eficiencia: 80, inadimplencia: 12 },
];

const EficienciaChart = () => {
  return (
    <Card className="border-none shadow-sm">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-sm font-bold text-foreground">Eficiência & Inadimplência</CardTitle>
            <p className="text-xs text-muted-foreground">Tendência mensal — Histórico</p>
          </div>
          <div className="flex items-center gap-4 text-[10px]">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-success" />
              <span className="text-muted-foreground">Eficiência</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-destructive" />
              <span className="text-muted-foreground">Inadimplência</span>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="gradEficiencia" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(160, 60%, 45%)" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="hsl(160, 60%, 45%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 13%, 91%)" />
              <XAxis dataKey="mes" tick={{ fontSize: 10, fill: "hsl(215, 13%, 44%)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "hsl(215, 13%, 44%)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} domain={[0, 110]} />
              <Tooltip
                contentStyle={{
                  background: "white",
                  border: "1px solid hsl(220, 13%, 91%)",
                  borderRadius: "8px",
                  fontSize: "11px",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                }}
                formatter={(value: number) => [`${value}%`]}
              />
              <Area
                type="monotone"
                dataKey="eficiencia"
                stroke="hsl(160, 60%, 45%)"
                strokeWidth={2}
                fill="url(#gradEficiencia)"
                dot={false}
              />
              <Area
                type="monotone"
                dataKey="inadimplencia"
                stroke="hsl(0, 72%, 51%)"
                strokeWidth={2}
                strokeDasharray="6 4"
                fill="none"
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
};

export default EficienciaChart;
