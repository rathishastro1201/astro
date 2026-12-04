import { Loader2 } from "lucide-react";

export default function LoadingDash({ label = "Loading dashboard…" }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-slate-400">
      <Loader2 className="w-8 h-8 animate-spin mb-3" />
      <div className="text-sm">{label}</div>
    </div>
  );
}