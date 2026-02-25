import Header from "@/components/dashboard/Header";
import AlertBanner from "@/components/dashboard/AlertBanner";
import KpiCards from "@/components/dashboard/KpiCards";
import RecebimentosChart from "@/components/dashboard/RecebimentosChart";
import ComparativoAnual from "@/components/dashboard/ComparativoAnual";
import EficienciaChart from "@/components/dashboard/EficienciaChart";
import RankingTable from "@/components/dashboard/RankingTable";

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="max-w-[1440px] mx-auto px-6 lg:px-10 py-6 space-y-6">
        <AlertBanner />
        <KpiCards />

        {/* Charts row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <RecebimentosChart />
          </div>
          <ComparativoAnual />
        </div>

        {/* Eficiência chart */}
        <EficienciaChart />

        {/* Ranking table */}
        <RankingTable />
      </main>
    </div>
  );
};

export default Index;
