import Sidebar from "@/components/dashboard/Sidebar";
import KpiCards from "@/components/dashboard/KpiCards";
import EvolucaoChart from "@/components/dashboard/EvolucaoChart";
import VerticalChart from "@/components/dashboard/VerticalChart";
import RankingTable from "@/components/dashboard/RankingTable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CalendarDays } from "lucide-react";

const Index = () => {
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 overflow-y-auto min-w-0">
        <div className="max-w-[1440px] mx-auto px-6 py-8 lg:px-10">
          {/* Header */}
          <header className="mb-8 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              <h1 className="text-xl font-black text-foreground tracking-tight">Ranking de Inadimplência</h1>
              <p className="text-sm text-muted-foreground mt-1">Performance por empreendimento · Tiers · Tendências</p>
            </div>
            <div className="flex items-center gap-2 px-4 py-2.5 bg-card rounded-xl border shadow-sm">
              <CalendarDays className="w-4 h-4 text-muted-foreground" />
              <div>
                <div className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Fechamento</div>
                <div className="text-sm font-black text-foreground tracking-tight">Jan/2026</div>
              </div>
            </div>
          </header>

          {/* KPI Cards */}
          <section className="mb-8">
            <KpiCards />
          </section>

          {/* Tabs */}
          <Tabs defaultValue="ranking" className="space-y-6">
            <TabsList className="bg-card border shadow-sm h-11 p-1">
              <TabsTrigger value="ranking" className="text-xs font-bold data-[state=active]:shadow-sm">
                Ranking Geral
              </TabsTrigger>
              <TabsTrigger value="comparativo" className="text-xs font-bold data-[state=active]:shadow-sm">
                Comparativo
              </TabsTrigger>
              <TabsTrigger value="evolucao" className="text-xs font-bold data-[state=active]:shadow-sm">
                Evolução Temporal
              </TabsTrigger>
            </TabsList>

            <TabsContent value="ranking">
              <RankingTable />
            </TabsContent>

            <TabsContent value="comparativo">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <EvolucaoChart />
                <VerticalChart />
              </div>
            </TabsContent>

            <TabsContent value="evolucao">
              <EvolucaoChart />
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
};

export default Index;
