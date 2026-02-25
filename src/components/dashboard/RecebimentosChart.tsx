import { Bar, BarChart, CartesianGrid, XAxis, YAxis, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const data = [
  { mes: "Fev/23", boletado: 3.6, recebido: 3.7 },
  { mes: "Mai/23", boletado: 5.3, recebido: 6.1 },
  { mes: "Ago/23", boletado: 6.4, recebido: 6.8 },
  { mes: "Nov/23", boletado: 9.7, recebido: 8.6 },
  { mes: "Fev/24", boletado: 7.2, recebido: 6.5 },
  { mes: "Mai/24", boletado: 8.1, recebido: 7.4 },
  { mes: "Ago/24", boletado: 6.8, recebido: 6.2 },
  { mes: "Nov/24", boletado: 10.5, recebido: 9.1 },
  { mes: "Fev/25", boletado: 7.8, recebido: 7.2 },
  { mes: "Mai/25", boletado: 9.2, recebido: 8.5 },
  { mes: "Ago/25", boletado: 8.4, recebido: 7.9 },
  { mes: "Nov/25", boletado: 14.6, recebido: 12.3 },
];

const RecebimentosChart = () => {
  return (
    <Card className="border-none shadow-sm">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-sm font-bold text-foreground">Recebimentos Mensais</CardTitle>
            <p className="text-xs text-muted-foreground">Boletado vs Recebido — Histórico 36 meses</p>
          </div>
          <div className="flex items-center gap-4 text-[10px]">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-primary" />
              <span className="text-muted-foreground">Boletado</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-teal" />
              <span className="text-muted-foreground">Recebido</span>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 0 }} barGap={2}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 13%, 91%)" vertical={false} />
              <XAxis dataKey="mes" tick={{ fontSize: 10, fill: "hsl(215, 13%, 44%)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "hsl(215, 13%, 44%)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}M`} />
              <Tooltip
                contentStyle={{
                  background: "white",
                  border: "1px solid hsl(220, 13%, 91%)",
                  borderRadius: "8px",
                  fontSize: "11px",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                }}
                formatter={(value: number) => [`R$ ${value}M`]}
              />
              <Bar dataKey="boletado" fill="hsl(210, 100%, 50%)" radius={[3, 3, 0, 0]} barSize={12} opacity={0.7} />
              <Bar dataKey="recebido" fill="hsl(174, 62%, 47%)" radius={[3, 3, 0, 0]} barSize={12} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
};

export default RecebimentosChart;
