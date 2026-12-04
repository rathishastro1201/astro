import { ShieldCheck } from "lucide-react";

// Role + jurisdiction banner shown at the top of every dashboard and in the app header.
export default function DashHeader({ user, title, subtitle }) {
  if (!user) return null;
  return (
    <div className="bg-gradient-to-r from-slate-900 to-slate-800 rounded-xl p-5 text-white shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-cyan-300 text-xs font-medium uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" /> {title || `${user.label || user.role} Dashboard`}
          </div>
          <div className="text-xl font-bold mt-1">{user.full_name || user.email}</div>
          {subtitle && <div className="text-sm text-slate-300 mt-0.5">{subtitle}</div>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip label="Logged in as" value={user.short || user.role} />
          <Chip label={user.jurisdictionLabel || "Jurisdiction"} value={user.jurisdictionValue || user.jurisdiction || "—"} />
        </div>
      </div>
    </div>
  );
}

function Chip({ label, value }) {
  return (
    <div className="bg-slate-700/60 rounded-lg px-3 py-1.5">
      <div className="text-[10px] text-slate-400 uppercase tracking-wider">{label}</div>
      <div className="text-sm font-semibold text-white">{value}</div>
    </div>
  );
}