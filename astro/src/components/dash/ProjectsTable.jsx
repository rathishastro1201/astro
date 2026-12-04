import { Link } from "react-router-dom";
import { RiskBadge, StatusBadge } from "@/components/Badges";
import { formatINR } from "@/lib/guardian";

// Compact projects table for dashboards. Links to the full project workspace.
export default function ProjectsTable({ projects, emptyLabel = "No projects." }) {
  if (!projects || projects.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-400">
        {emptyLabel}
      </div>
    );
  }
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-2.5 font-medium">Project</th>
              <th className="text-left px-4 py-2.5 font-medium">District</th>
              <th className="text-left px-4 py-2.5 font-medium">Progress</th>
              <th className="text-left px-4 py-2.5 font-medium">Fund Util.</th>
              <th className="text-left px-4 py-2.5 font-medium">Status</th>
              <th className="text-left px-4 py-2.5 font-medium">Risk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {projects.map(p => {
              const util = p.sanctioned_amount ? Math.round((p.spent_amount / p.sanctioned_amount) * 100) : 0;
              return (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5">
                    <Link to={`/projects/${p.project_code}`} className="block">
                      <div className="font-mono text-xs text-cyan-700 font-semibold">{p.project_code}</div>
                      <div className="text-slate-800 font-medium truncate max-w-[220px]">{p.name}</div>
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{p.district}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-cyan-500" style={{ width: `${p.physical_progress || 0}%` }} />
                      </div>
                      <span className="text-xs text-slate-600">{p.physical_progress || 0}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 text-xs">{util}% · {formatINR(p.spent_amount)}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={p.map_status} /></td>
                  <td className="px-4 py-2.5"><RiskBadge level={p.risk_level} score={p.risk_score} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}