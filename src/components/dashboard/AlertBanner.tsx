import { AlertTriangle } from "lucide-react";

const AlertBanner = () => {
  return (
    <div className="bg-warning/5 border border-warning/20 rounded-xl px-5 py-3 flex items-center gap-3">
      <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0" />
      <p className="text-xs font-medium text-foreground">
        Eficiência de cobrança em queda: <span className="font-mono font-bold">81.25%</span>
      </p>
    </div>
  );
};

export default AlertBanner;
