import { CalendarDays } from "lucide-react";

const Header = () => {
  return (
    <header className="bg-card border-b sticky top-0 z-10">
      <div className="max-w-[1440px] mx-auto px-6 lg:px-10 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-teal flex items-center justify-center text-teal-foreground text-xs font-black">
            TG
          </div>
          <div>
            <h1 className="text-sm font-bold text-foreground leading-tight">Dashboard Financeiro</h1>
            <p className="text-[11px] text-muted-foreground">Análise de Carteira · Recebimentos · Inadimplência</p>
          </div>
        </div>

        <div className="flex items-center gap-2 px-4 py-2 bg-muted rounded-lg">
          <CalendarDays className="w-4 h-4 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">Fechamento:</span>
          <span className="text-xs font-bold text-foreground">Jan/26</span>
          <span className="text-[10px] font-semibold text-teal bg-teal/10 px-2 py-0.5 rounded-full">36 meses</span>
        </div>
      </div>
    </header>
  );
};

export default Header;
