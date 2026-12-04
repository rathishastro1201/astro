export function RiskBadge({ level, score }) {
  const colors = {
    LOW: "bg-emerald-100 text-emerald-700 border-emerald-200",
    MEDIUM: "bg-amber-100 text-amber-700 border-amber-200",
    HIGH: "bg-orange-100 text-orange-700 border-orange-200",
    CRITICAL: "bg-red-100 text-red-700 border-red-200",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${colors[level] || colors.LOW}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${level === "CRITICAL" ? "bg-red-500" : level === "HIGH" ? "bg-orange-500" : level === "MEDIUM" ? "bg-amber-500" : "bg-emerald-500"}`} />
      {level || "LOW"}{score !== undefined && <span className="opacity-70">· {score}/100</span>}
    </span>
  );
}

export function StatusBadge({ status, label }) {
  const colors = {
    verified: "bg-emerald-100 text-emerald-700",
    under_review: "bg-yellow-100 text-yellow-700",
    clarification: "bg-orange-100 text-orange-700",
    warning: "bg-red-100 text-red-700",
    escalated: "bg-slate-800 text-white",
    completed: "bg-emerald-100 text-emerald-700",
    in_progress: "bg-blue-100 text-blue-700",
    new: "bg-cyan-100 text-cyan-700",
    resolved: "bg-emerald-100 text-emerald-700",
  };
  return <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${colors[status] || "bg-slate-100 text-slate-700"}`}>{label || status}</span>;
}