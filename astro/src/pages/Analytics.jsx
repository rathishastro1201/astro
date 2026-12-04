import { useEffect, useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import StatCard from "@/components/StatCard";
import { BarChart3, CheckCircle2, AlertTriangle, ShieldAlert, MapPin, AlertOctagon, Wallet, FileSearch } from "lucide-react";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, LineChart, Line, CartesianGrid } from "recharts";
import { formatINR } from "@/lib/guardian";
import { getDemoUser } from "@/lib/demoAuth";
import { getLocalDashboard, getLocalProjects } from "@/lib/localData";
import {
  computeFeasibility, assessLandStatus, landStatusLabel, landStatusTone,
  financialStatusLabel, financialStatusTone
} from "@/lib/feasibility";

export default function Analytics() {
  const [findings, setFindings] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("project_code");
  const [sortDir, setSortDir] = useState(1);

  useEffect(() => {
    (async () => {
      if (getDemoUser()) {
        const user = getDemoUser();
        const local = getLocalDashboard(user);
        setFindings(local.findings);
        setProjects(getLocalProjects());
        setLoading(false);
        return;
      }
      setFindings(await base44.entities.AIFinding.list("-created_date", 300));
      setProjects(await base44.entities.Project.list("-created_date", 200));
      setLoading(false);
    })();
  }, []);

  // Per-project feasibility + land status (computed once).
  const rows = useMemo(() => projects.map(p => {
    const land = assessLandStatus(p);
    const f = computeFeasibility(p);
    return { ...p, _land: land, _f: f };
  }), [projects]);

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-slate-200 border-t-cyan-600 rounded-full animate-spin" /></div>;

  // ---- Summary cards (spec §18) ----
  const within = rows.filter(r => r._f.financialStatus === "WITHIN_SANCTION").length;
  const near = rows.filter(r => r._f.financialStatus === "CLOSE_TO_LIMIT").length;
  const exceeds = rows.filter(r => r._f.financialStatus === "EXCEEDS_SANCTION").length;
  const landPending = rows.filter(r => r._land === "PENDING_VERIFICATION").length;
  const landIssues = rows.filter(r => ["ISSUE_DETECTED", "NOT_SUITABLE"].includes(r._land)).length;
  const highRisk = rows.filter(r => ["HIGH", "CRITICAL"].includes(r.risk_level)).length;
  const needsReview = rows.filter(r => r._f.financialStatus === "EXCEEDS_SANCTION" || ["ISSUE_DETECTED", "NOT_SUITABLE"].includes(r._land) || ["HIGH", "CRITICAL"].includes(r.risk_level)).length;

  const cards = [
    { label: "Total Projects", value: rows.length, icon: BarChart3, tone: "cyan" },
    { label: "Within Sanction", value: within, icon: CheckCircle2, tone: "emerald" },
    { label: "Near Sanction Limit", value: near, icon: AlertTriangle, tone: "amber" },
    { label: "Exceeding Sanction", value: exceeds, icon: ShieldAlert, tone: "red" },
    { label: "Land Verification Pending", value: landPending, icon: MapPin, tone: "indigo" },
    { label: "Land/Site Issues", value: landIssues, icon: AlertOctagon, tone: "orange" },
    { label: "High Financial Risk", value: highRisk, icon: Wallet, tone: "red" },
    { label: "Projects Requiring Review", value: needsReview, icon: FileSearch, tone: "slate" }
  ];

  // ---- Anomaly distribution (spec §1) ----
  const cats = [
    { key: "financial", label: "Financial" }, { key: "photo", label: "Photo" }, { key: "gps", label: "GPS" },
    { key: "progress", label: "Progress" }, { key: "bill", label: "Bill" }, { key: "duplicate", label: "Duplicate" },
    { key: "delay", label: "Delay" }, { key: "compliance", label: "Compliance" }, { key: "material", label: "Material" }
  ];
  const catData = cats.map(c => ({ name: c.label, value: findings.filter(f => f.category === c.key).length }));

  // ---- District risk (spec §2) ----
  const districtRisk = Object.entries(projects.reduce((acc, p) => {
    if (!p.district) return acc;
    if (!acc[p.district]) acc[p.district] = { risk: 0, count: 0 };
    acc[p.district].risk += p.risk_score || 0; acc[p.district].count++;
    return acc;
  }, {})).map(([d, v]) => ({ district: d, risk: Math.round(v.risk / v.count) })).sort((a, b) => b.risk - a.risk).slice(0, 12);

  // ---- Sanction vs Estimated Completion (spec §13) ----
  const sanctionData = rows.slice(0, 12).map(r => ({
    name: shortCode(r.project_code),
    sanction: Math.round((r._f.sanctioned || 0) / 100000), // ₹ Lakhs
    estimated: r._f.estimatedTotal != null ? Math.round(r._f.estimatedTotal / 100000) : 0
  }));

  // ---- Completion percentage (spec §14) ----
  const completionData = rows.slice(0, 12).map(r => ({ name: shortCode(r.project_code), completion: r._f.completionPct }));

  // ---- Risk trend (kept) ----
  const trendData = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"].map((m, i) => ({ month: m, risk: 35 + i * 5, anomalies: Math.round(findings.length * (0.3 + i * 0.08)) }));

  // ---- Project status table (spec §15) ----
  const filteredRows = rows.filter(r => {
    if (filter !== "all" && r._f.financialStatus !== filter && !(filter === "LAND_PENDING" && r._land === "PENDING_VERIFICATION")) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (!(r.project_code?.toLowerCase().includes(q) || r.name?.toLowerCase().includes(q) || r.district?.toLowerCase().includes(q))) return false;
    }
    return true;
  }).sort((a, b) => {
    const av = sortVal(a, sortKey), bv = sortVal(b, sortKey);
    if (typeof av === "string") return av.localeCompare(bv) * sortDir;
    return (av - bv) * sortDir;
  });

  function setSort(k) {
    if (sortKey === k) setSortDir(d => -d); else { setSortKey(k); setSortDir(1); }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Monitoring Dashboard</h1>
        <p className="text-sm text-slate-500 mt-1">Financial feasibility, land/site status, and completion forecast for every project</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {cards.map(c => <StatCard key={c.label} label={c.label} value={c.value} icon={c.icon} tone={c.tone} />)}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Anomaly Distribution" xLabel="Anomaly Type" yLabel="Number of Anomalies">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={catData} margin={{ left: 10, right: 10, bottom: 60 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-30} textAnchor="end" height={70} label={{ value: "Anomaly Type", position: "insideBottom", offset: -2, style: { fontSize: 11, fill: "#64748b" } }} />
              <YAxis tick={{ fontSize: 11 }} label={{ value: "Number of Anomalies", angle: -90, position: "insideLeft", style: { fontSize: 11, fill: "#64748b", textAnchor: "middle" } }} />
              <Tooltip />
              <Bar dataKey="value" fill="#0891b2" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="District Risk" xLabel="Risk Score" yLabel="District">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={districtRisk} layout="vertical" margin={{ left: 20, right: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11 }} label={{ value: "Risk Score", position: "insideBottom", offset: -2, style: { fontSize: 11, fill: "#64748b" } }} />
              <YAxis dataKey="district" type="category" tick={{ fontSize: 10 }} width={80} label={{ value: "District", angle: -90, position: "insideLeft", style: { fontSize: 11, fill: "#64748b", textAnchor: "middle" } }} />
              <Tooltip />
              <Bar dataKey="risk" fill="#dc2626" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Sanction Amount vs Estimated Completion Cost" xLabel="Project" yLabel="Amount (₹ Lakh)">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={sanctionData} margin={{ left: 10, right: 10, bottom: 50 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-30} textAnchor="end" height={60} label={{ value: "Project", position: "insideBottom", offset: -2, style: { fontSize: 11, fill: "#64748b" } }} />
              <YAxis tick={{ fontSize: 11 }} label={{ value: "Amount (₹ Lakh)", angle: -90, position: "insideLeft", style: { fontSize: 11, fill: "#64748b", textAnchor: "middle" } }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="sanction" name="Sanction Amount" fill="#0891b2" radius={[4, 4, 0, 0]} />
              <Bar dataKey="estimated" name="Estimated Completion Cost" fill="#f97316" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Project Completion Status" xLabel="Project" yLabel="Completion Percentage (%)">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={completionData} margin={{ left: 10, right: 10, bottom: 50 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-30} textAnchor="end" height={60} label={{ value: "Project", position: "insideBottom", offset: -2, style: { fontSize: 11, fill: "#64748b" } }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} label={{ value: "Completion %", angle: -90, position: "insideLeft", style: { fontSize: 11, fill: "#64748b", textAnchor: "middle" } }} />
              <Tooltip />
              <Bar dataKey="completion" name="Completion %" fill="#16a34a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Risk Trend" xLabel="Month" yLabel="Risk Score">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trendData} margin={{ left: 10, right: 10, bottom: 30 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} label={{ value: "Month", position: "insideBottom", offset: -2, style: { fontSize: 11, fill: "#64748b" } }} />
              <YAxis tick={{ fontSize: 11 }} label={{ value: "Risk Score", angle: -90, position: "insideLeft", style: { fontSize: 11, fill: "#64748b", textAnchor: "middle" } }} />
              <Tooltip />
              <Line type="monotone" dataKey="risk" stroke="#dc2626" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Severity Breakdown" xLabel="Severity" yLabel="Count">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={["LOW", "MEDIUM", "HIGH", "CRITICAL"].map(s => ({ name: s, value: findings.filter(f => f.severity === s).length }))} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                {["#16a34a", "#eab308", "#f97316", "#dc2626"].map((c, i) => <Cell key={i} fill={c} />)}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Project status table */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
          <div className="text-sm font-semibold text-slate-700">PROJECT FINANCIAL BLUEPRINT TABLE</div>
          <div className="flex items-center gap-2 flex-wrap">
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search project, code, district…" className="text-sm px-3 py-1.5 border border-slate-200 rounded-lg outline-none focus:border-cyan-400 w-56" />
            <select value={filter} onChange={e => setFilter(e.target.value)} className="text-sm px-2.5 py-1.5 border border-slate-200 rounded-lg outline-none focus:border-cyan-400">
              <option value="all">All Statuses</option>
              <option value="WITHIN_SANCTION">Within Sanction</option>
              <option value="CLOSE_TO_LIMIT">Near Limit</option>
              <option value="EXCEEDS_SANCTION">Exceeds Sanction</option>
              <option value="INSUFFICIENT_DATA">Insufficient Data</option>
              <option value="LAND_PENDING">Land Pending</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                <Th label="Project" k="name" sortKey={sortKey} sortDir={sortDir} setSort={setSort} />
                <th className="px-3 py-2">Land Status</th>
                <Th label="Progress" k="completionPct" sortKey={sortKey} sortDir={sortDir} setSort={setSort} />
                <Th label="Sanction" k="sanctioned_amount" sortKey={sortKey} sortDir={sortDir} setSort={setSort} />
                <Th label="Spent" k="spent_amount" sortKey={sortKey} sortDir={sortDir} setSort={setSort} />
                <Th label="Est. Completion" k="estimatedTotal" sortKey={sortKey} sortDir={sortDir} setSort={setSort} />
                <th className="px-3 py-2">Financial Status</th>
                <Th label="Risk" k="risk_score" sortKey={sortKey} sortDir={sortDir} setSort={setSort} />
              </tr>
            </thead>
            <tbody>
              {filteredRows.map(r => (
                <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2">
                    <div className="font-medium text-slate-800">{r.name}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{r.project_code}</div>
                  </td>
                  <td className="px-3 py-2"><span className={`text-[11px] px-2 py-0.5 rounded-full border ${landStatusTone(r._land)}`}>{landStatusLabel(r._land)}</span></td>
                  <td className="px-3 py-2">{r._f.completionPct}%</td>
                  <td className="px-3 py-2">{formatINR(r._f.sanctioned)}</td>
                  <td className="px-3 py-2">{formatINR(r._f.spent)}</td>
                  <td className="px-3 py-2">{r._f.estimatedTotal != null ? formatINR(r._f.estimatedTotal) : <span className="text-slate-400">—</span>}</td>
                  <td className="px-3 py-2"><span className={`text-[11px] px-2 py-0.5 rounded-full border ${financialStatusTone(r._f.financialStatus)}`}>{financialStatusLabel(r._f.financialStatus)}</span></td>
                  <td className="px-3 py-2"><span className="text-xs">{r.risk_level || "LOW"} · {r.risk_score || 0}</span></td>
                </tr>
              ))}
              {filteredRows.length === 0 && <tr><td colSpan={8} className="text-center text-slate-400 py-6">No projects match the filter.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ChartCard({ title, xLabel, yLabel, children }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="text-sm font-semibold text-slate-700 mb-1">{title}</div>
      <div className="text-[11px] text-slate-400 mb-2">X-axis: {xLabel} · Y-axis: {yLabel}</div>
      {children}
    </div>
  );
}

function Th({ label, k, sortKey, sortDir, setSort }) {
  const active = sortKey === k;
  return (
    <th className="px-3 py-2 cursor-pointer select-none hover:text-slate-700" onClick={() => setSort(k)}>
      {label} {active ? (sortDir === 1 ? "▲" : "▼") : ""}
    </th>
  );
}

function shortCode(code) {
  if (!code) return "";
  const parts = code.split("-");
  return parts.length > 1 ? parts[parts.length - 1] : code;
}

function sortVal(r, k) {
  if (k === "completionPct") return r._f.completionPct;
  if (k === "estimatedTotal") return r._f.estimatedTotal ?? -1;
  if (k === "sanctioned_amount") return r._f.sanctioned;
  if (k === "spent_amount") return r._f.spent;
  if (k === "risk_score") return r.risk_score || 0;
  if (k === "name") return r.name || "";
  return r.project_code || "";
}