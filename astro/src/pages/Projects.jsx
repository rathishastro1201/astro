import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { RiskBadge, StatusBadge } from "@/components/Badges";
import { formatINR, filterProjectsForUser, statusLabel } from "@/lib/guardian";
import { getDemoUser } from "@/lib/demoAuth";
import { getLocalProjects } from "@/lib/localData";
import { Search, Filter } from "lucide-react";

const DISTRICTS = ["Chennai", "Coimbatore", "Madurai", "Tiruppur", "Krishnagiri", "Salem", "Erode", "Tiruchirappalli", "Thanjavur", "Tirunelveli", "Vellore", "Kanyakumari", "Dindigul", "Namakkal", "Dharmapuri", "Karur", "Sivaganga", "Virudhunagar", "Thoothukudi", "Cuddalore", "Villupuram", "Chengalpattu", "Kancheepuram", "Ranipet", "Tirupattur", "Tenkasi", "Mayiladuthurai", "Nagapattinam", "Ramanathapuram", "Perambalur", "Ariyalur", "Nilgiris"];

export default function Projects() {
  const [params] = useSearchParams();
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState(params.get("q") || "");
  const [district, setDistrict] = useState("");
  const [risk, setRisk] = useState(params.get("risk") || "");

  useEffect(() => {
    (async () => {
      if (getDemoUser()) {
        const u = getDemoUser();
        setUser(u);
        setProjects(filterProjectsForUser(getLocalProjects(), u));
        setLoading(false);
        return;
      }
      const u = await base44.auth.me();
      setUser(u);
      const all = await base44.entities.Project.list("-risk_score", 200);
      setProjects(filterProjectsForUser(all, u));
      setLoading(false);
    })();
  }, []);

  let filtered = projects;
  if (q) filtered = filtered.filter(p => (p.project_code + " " + p.name + " " + (p.constituency || "")).toLowerCase().includes(q.toLowerCase()));
  if (district) filtered = filtered.filter(p => p.district === district);
  if (risk) filtered = filtered.filter(p => p.risk_level === risk);

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-slate-200 border-t-cyan-600 rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Projects</h1>
        <p className="text-sm text-slate-500 mt-1">{filtered.length} projects {user?.role === "MP" ? `in ${user.jurisdiction}` : user?.role === "DA" ? `in ${user.jurisdiction}` : "across Tamil Nadu"}</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search project code or name..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-100 rounded-lg border border-transparent focus:border-cyan-400 focus:bg-white outline-none" />
        </div>
        <select value={district} onChange={e => setDistrict(e.target.value)} className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white">
          <option value="">All Districts</option>
          {DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <select value={risk} onChange={e => setRisk(e.target.value)} className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white">
          <option value="">All Risk Levels</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="CRITICAL">Critical</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wide">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Project</th>
                <th className="text-left px-4 py-3 font-medium">District</th>
                <th className="text-left px-4 py-3 font-medium">Progress</th>
                <th className="text-left px-4 py-3 font-medium">Expenditure</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-left px-4 py-3 font-medium">Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map(p => (
                <tr key={p.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => window.location.href = "/projects/" + p.project_code}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{p.name}</div>
                    <div className="text-xs text-slate-500">{p.project_code} · {p.constituency}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{p.district}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div className="h-full bg-cyan-500" style={{ width: (p.physical_progress || 0) + "%" }} />
                      </div>
                      <span className="text-xs text-slate-600">{p.physical_progress}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatINR(p.spent_amount)} <span className="text-xs text-slate-400">/ {formatINR(p.sanctioned_amount)}</span></td>
                  <td className="px-4 py-3"><StatusBadge status={p.status} label={statusLabel(p.status)} /></td>
                  <td className="px-4 py-3"><RiskBadge level={p.risk_level} score={p.risk_score} /></td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No projects found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}