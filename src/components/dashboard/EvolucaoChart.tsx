import { Area, AreaChart, CartesianGrid, XAxis, YAxis, ReferenceLine, ResponsiveContainer, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { evolucaoMensal } from "@/data/mockData";

const EvolucaoChart = () => {
  return (
    <Card className="border-none shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-bold text-foreground">Evolução da Inadimplência</CardTitle>
        <p className="text-xs text-muted-foreground">Últimos 6 meses vs meta</p>
      </CardHeader>
      <CardContent>
        <div className="h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={evolucaoMensal} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="gradInadimplencia" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(220, 70%, 50%)" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="hsl(220, 70%, 50%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 13%, 91%)" />
              <XAxis dataKey="mes" tick={{ fontSize: 11, fill: "hsl(220, 10%, 50%)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(220, 10%, 50%)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} domain={[0, 'auto']} />
              <Tooltip
                contentStyle={{
                  background: "hsl(222, 47%, 11%)",
                  border: "none",
                  borderRadius: "8px",
                  color: "white",
                  fontSize: "12px",
                }}
                formatter={(value: number) => [`${value}%`]}
              />
              <ReferenceLine y={7} stroke="hsl(152, 60%, 40%)" strokeDasharray="6 4" strokeWidth={1.5} label={{ value: "Meta 7%", position: "insideTopRight", fill: "hsl(152, 60%, 40%)", fontSize: 10 }} />
              <Area
                type="monotone"
                dataKey="inadimplencia"
                stroke="hsl(220, 70%, 50%)"
                strokeWidth={2.5}
                fill="url(#gradInadimplencia)"
                dot={{ r: 4, fill: "hsl(220, 70%, 50%)", strokeWidth: 2, stroke: "white" }}
                activeDot={{ r: 6 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
};

export default EvolucaoChart;
