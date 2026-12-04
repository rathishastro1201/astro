import { useState } from "react";
import { Search, X, Loader2, MapPin, ShieldAlert, FileText, ArrowRight } from "lucide-react";
import { searchProject } from "@/lib/dashboardData";
import { RiskBadge, StatusBadge } from "@/components/Badges";
import { formatINR } from "@/lib/guardian";
import ProjectFlowChart from "./ProjectFlowChart";

// Project-code search with a results drawer showing the flowchart + details,
// scoped to the caller's role (enforced server-side).
export default function ProjectCodeSearch({ user }) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [searched, setSearched] = useState(false);

  async function doSearch(e) {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setSearched(true);
    try {
      const data = await searchProject(user, code.trim().toUpperCase());
      setResult(data);
    } catch {
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="text-sm font-semibold text-slate-700 mb-3">SEARCH BY PROJECT CODE</div>
      <form onSubmit={doSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={code}
            onChange={e => setCode(e.target.value)}
            placeholder="e.g. MPLADS-2026-00125"
            className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-100 rounded-lg border border-transparent focus:border-cyan-400 focus:bg-white outline-none font-mono"
          />
        </div>
        <button type="submit" disabled={loading}
          className="px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:opacity-50 flex items-center gap-2">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Search
        </button>
      </form>

      {searched && (
        <div className="mt-4">
          {loading ? (
            <div className="text-sm text-slate-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Fetching project…</div>
          ) : !result || !result.permitted ? (
            <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
              <ShieldAlert className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <div>
                <div className="font-semibold">Project not found or not permitted</div>
                <div className="text-xs text-amber-700 mt-0.5">
                  This project is outside your jurisdiction ({user.jurisdictionValue || user.jurisdiction}). You can only view projects assigned to your role.
                </div>
              </div>
            </div>
          ) : (
            <ProjectResult result={result} user={user} />
          )}
        </div>
      )}
    </div>
  );
}

function ProjectResult({ result, user }) {
  const [open, setOpen] = useState(true);
  const p = result.project;
  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden">
      <div className="flex items-start justify-between p-4 bg-slate-50">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-semibold text-slate-900">{p.project_code}</span>
            <StatusBadge status={p.map_status} />
            <RiskBadge level={p.risk_level} score={p.risk_score} />
          </div>
          <div className="text-sm font-medium text-slate-800 mt-1">{p.name}</div>
          <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
            <MapPin className="w-3 h-3" /> {p.district} · {p.constituency}
          </div>
        </div>
        <button onClick={() => setOpen(!open)} className="text-slate-400 hover:text-slate-600">
          <X className="w-4 h-4" />
        </button>
      </div>
      {open && (
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <Metric label="Sanctioned" value={formatINR(p.sanctioned_amount)} />
            <Metric label="Spent" value={formatINR(p.spent_amount)} />
            <Metric label="Physical Progress" value={`${p.physical_progress || 0}%`} />
            <Metric label="Financial Progress" value={`${p.financial_progress || 0}%`} />
          </div>
          <ProjectFlowChart project={p} />
          {result.findings?.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-slate-600 uppercase mb-2 flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" /> AI Findings ({result.findings.length})
              </div>
              <div className="space-y-1.5">
                {result.findings.slice(0, 4).map((f, i) => (
                  <div key={i} className="text-xs p-2 bg-amber-50 border border-amber-100 rounded">
                    <span className="font-medium text-amber-800">{f.category}</span> · {f.reason}
                  </div>
                ))}
              </div>
            </div>
          )}
          {result.bills?.length > 0 && (
            <div className="text-xs text-slate-500 flex items-center gap-1">
              <FileText className="w-3.5 h-3.5" /> {result.bills.length} bill(s) on record
            </div>
          )}
          <a href={`#/projects/${p.project_code}`} className="inline-flex items-center gap-1 text-sm text-cyan-700 font-medium hover:underline">
            Open full project workspace <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div className="bg-slate-50 rounded-lg p-2.5">
      <div className="text-[10px] text-slate-500 uppercase tracking-wide">{label}</div>
      <div className="text-sm font-semibold text-slate-800 mt-0.5">{value}</div>
    </div>
  );
}