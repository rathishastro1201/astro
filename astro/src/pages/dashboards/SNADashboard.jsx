import { Building2, FolderKanban, IndianRupee, CheckCircle2, ShieldAlert, AlertTriangle, Bot, Map } from "lucide-react";
import { useDashboard } from "@/hooks/useDashboard";
import DashHeader from "@/components/dash/DashHeader";
import StatGrid from "@/components/dash/StatGrid";
import ProjectCodeSearch from "@/components/dash/ProjectCodeSearch";
import MiniProjectMap from "@/components/dash/MiniProjectMap";
import DashSection from "@/components/dash/DashSection";
import LoadingDash from "@/components/dash/LoadingDash";
import { formatINR } from "@/lib/guardian";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

// State Nodal Authority dashboard — state-wide (Tamil Nadu) overview.
export default function SNADashboard({ user }) {
  const { data, loading } = useDashboard(user);
  if (loading || !data) return <LoadingDash label="Loading state overview…" />;
  const { projects, stats, districtBreakdown, findings } = data;
  const aiStats = {
    total: findings.length,
    high: findings.filter(f => ["HIGH", "CRITICAL"].includes(f.severity)).length,
    resolved: findings.filter(f => f.status === "resolved" || f.status === "false_positive").length,
    open: findings.filter(f => f.status === "new" || f.status === "under_review").length
  };

  return (
    <div className="space-y-5">
      <DashHeader user={user} title="State Nodal Authority Dashboard" subtitle="Tamil Nadu — state-wide monitoring" />

      <StatGrid stats={[
        { label: "Total Projects (TN)", value: stats.total, icon: FolderKanban, tone: "slate" },
        { label: "Completed", value: stats.completed, icon: CheckCircle2, tone: "emerald" },
        { label: "High-Risk", value: stats.highRisk, icon: ShieldAlert, tone: "red" },
        { label: "Warnings", value: stats.warning, icon: AlertTriangle, tone: "amber" },
        { label: "Fund Utilized", value: formatINR(stats.spent), sub: `of ${formatINR(stats.sanctioned)}`, icon: IndianRupee, tone: "cyan" },
        { label: "AI Anomalies", value: aiStats.total, sub: `${aiStats.open} open`, icon: Bot, tone: "indigo" },
        { label: "Districts", value: districtBreakdown.length, icon: Building2, tone: "slate" },
        { label: "Avg Progress", value: `${stats.avgProgress}%`, icon: CheckCircle2, tone: "emerald" }
      ]} />

      <ProjectCodeSearch user={user} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DashSection title="District-wise Projects" icon={Building2}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-slate-500 uppercase">
                <tr><th className="text-left py-2">District</th><th className="text-right py-2">Projects</th><th className="text-right py-2">Completed</th><th className="text-right py-2">High-Risk</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {districtBreakdown.map(d => (
                  <tr key={d.district}>
                    <td className="py-2 font-medium text-slate-700">{d.district}</td>
                    <td className="py-2 text-right">{d.total}</td>
                    <td className="py-2 text-right text-emerald-600">{d.completed}</td>
                    <td className="py-2 text-right text-red-600">{d.highRisk}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DashSection>
        <DashSection title="District-wise Expenditure" icon={IndianRupee}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={districtBreakdown} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={v => formatINR(v)} />
              <YAxis type="category" dataKey="district" tick={{ fontSize: 11 }} width={80} />
              <Tooltip formatter={v => formatINR(v)} />
              <Bar dataKey="spent" fill="#0ea5e9" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </DashSection>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <MiniProjectMap projects={projects} height={340} />
        </div>
        <DashSection title="AI Anomaly Statistics" icon={Bot}>
          <div className="space-y-2 text-sm">
            <Row label="Total findings" value={aiStats.total} />
            <Row label="Open / under review" value={aiStats.open} tone="amber" />
            <Row label="High / critical" value={aiStats.high} tone="red" />
            <Row label="Resolved / false-positive" value={aiStats.resolved} tone="emerald" />
          </div>
        </DashSection>
      </div>
    </div>
  );
}

function Row({ label, value, tone }) {
  const color = tone === "amber" ? "text-amber-600" : tone === "red" ? "text-red-600" : tone === "emerald" ? "text-emerald-600" : "text-slate-800";
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-slate-50">
      <span className="text-slate-600">{label}</span>
      <span className={`font-semibold ${color}`}>{value}</span>
    </div>
  );
}