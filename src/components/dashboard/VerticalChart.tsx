import { Bar, BarChart, CartesianGrid, XAxis, YAxis, ResponsiveContainer, Tooltip, Cell } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { verticalResumo } from "@/data/mockData";

const colors = [
  "hsl(220, 70%, 50%)",
  "hsl(0, 72%, 51%)",
  "hsl(152, 60%, 40%)",
  "hsl(38, 92%, 50%)",
  "hsl(280, 65%, 60%)",
];

const VerticalChart = () => {
  const data = verticalResumo.map(v => ({
    name: v.vertical.length > 12 ? v.vertical.slice(0, 12) + "…" : v.vertical,
    fullName: v.vertical,
    value: v.inadimplencia,
    variacao: v.variacao,
  }));

  return (
    <Card className="border-none shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-bold text-foreground">Inadimplência por Vertical</CardTitle>
        <p className="text-xs text-muted-foreground">Comparativo atual</p>
      </CardHeader>
      <CardContent>
        <div className="h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 13%, 91%)" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: "hsl(220, 10%, 50%)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(220, 10%, 50%)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
              <Tooltip
                contentStyle={{
                  background: "hsl(222, 47%, 11%)",
                  border: "none",
                  borderRadius: "8px",
                  color: "white",
                  fontSize: "12px",
                }}
                formatter={(value: number) => [`${value}%`, "Inadimplência"]}
              />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={32}>
                {data.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
};

export default VerticalChart;
