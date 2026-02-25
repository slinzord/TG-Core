import { LayoutDashboard, ShieldCheck, BarChart3, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { icon: LayoutDashboard, label: "Dashboard", active: false },
  { icon: ShieldCheck, label: "Inadimplência", active: true },
  { icon: BarChart3, label: "Carteira", active: false },
  { icon: Settings, label: "Configurações", active: false },
];

const Sidebar = () => {
  return (
    <aside className="w-[220px] flex-shrink-0 bg-navy flex flex-col min-h-screen sticky top-0">
      {/* Logo */}
      <div className="p-5 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center text-primary-foreground text-xs font-black tracking-tight">
            TG
          </div>
          <div>
            <div className="text-sidebar-primary-foreground text-sm font-bold leading-tight">TG Core</div>
            <div className="text-sidebar-foreground text-[10px] mt-0.5 opacity-60">Financeiro</div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-0.5">
        {navItems.map((item) => (
          <button
            key={item.label}
            className={cn(
              "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150",
              item.active
                ? "bg-sidebar-accent text-sidebar-primary"
                : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
            )}
          >
            <item.icon className="w-[18px] h-[18px]" />
            <span>{item.label}</span>
            {item.active && (
              <div className="ml-auto w-1.5 h-1.5 rounded-full bg-sidebar-primary" />
            )}
          </button>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-sidebar-accent flex items-center justify-center text-sidebar-primary text-xs font-bold">
            CS
          </div>
          <div className="min-w-0">
            <div className="text-sidebar-accent-foreground text-xs font-medium truncate">Caio Silva</div>
            <div className="text-sidebar-foreground text-[10px] opacity-50">Analista</div>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
