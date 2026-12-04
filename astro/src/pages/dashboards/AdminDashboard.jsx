import { Building2, FolderKanban, IndianRupee, CheckCircle2, ShieldAlert, AlertTriangle, Bot, TrendingUp, Map } from "lucide-react";
import { useDashboard } from "@/hooks/useDashboard";
import DashHeader from "@/components/dash/DashHeader";
import StatGrid from "@/components/dash/StatGrid";
import ProjectCodeSearch from "@/components/dash/ProjectCodeSearch";
import MiniProjectMap from "@/components/dash/MiniProjectMap";
import DashSection from "@/components/dash/DashSection";
import LoadingDash from "@/components/dash/LoadingDash";
import { formatINR } from "@/lib/guardian";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LineChart, Line } from "recharts";

// Ministry / Administrator dashboard — national/state-wide overview & system analytics.
export default function AdminDashboard({ user }) {
  const { data, loading } = useDashboard(user);
  if (loading || !data) return <LoadingDash label="Loading national overview…" />;
  const { projects, stats, districtBreakdown, findings, warnings } = data;

  const trendData = [
    { month: "Apr", anomalies: 4, warnings: 3 },
    { month: "May", anomalies: 6, warnings: 4 },
    { month: "Jun", anomalies: 5, warnings: 5 },
    { month: "Jul", anomalies: 8, warnings: 6 },
    { month: "Aug", anomalies: 7, warnings: 4 },
    { month: "Sep", anomalies: findings.length, warnings: warnings.filter(w => w.status !== "resolved").length }
  ];

  return (
    <div className="space-y-5">
      <DashHeader user={user} title="Ministry / Administrator Dashboard" subtitle="National & state-wide oversight" />

      <StatGrid stats={[
        { label: "Total Projects", value: stats.total, icon: FolderKanban, tone: "slate" },
        { label: "States", value: 1, sub: "Tamil Nadu", icon: Building2, tone: "cyan" },
        { label: "Districts", value: districtBreakdown.length, icon: Building2, tone: "indigo" },
        { label: "Constituencies", value: new Set(projects.map(p => p.constituency)).size, icon: Map, tone: "slate" },
        { label: "Fund Utilized", value: formatINR(stats.spent), sub: `of ${formatINR(stats.sanctioned)}`, icon: IndianRupee, tone: "emerald" },
        { label: "Completed", value: stats.completed, icon: CheckCircle2, tone: "emerald" },
        { label: "High-Risk", value: stats.highRisk, icon: ShieldAlert, tone: "red" },
        { label: "AI Anomalies", value: findings.length, icon: Bot, tone: "amber" }
      ]} />

      <ProjectCodeSearch user={user} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DashSection title="District-wise Statistics" icon={Building2}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-slate-500 uppercase">
                <tr><th className="text-left py-2">District</th><th className="text-right py-2">Projects</th><th className="text-right py-2">Spent</th><th className="text-right py-2">Completed</th><th className="text-right py-2">Risk</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {districtBreakdown.map(d => (
                  <tr key={d.district}>
                    <td className="py-2 font-medium text-slate-700">{d.district}</td>
                    <td className="py-2 text-right">{d.total}</td>
                    <td className="py-2 text-right">{formatINR(d.spent)}</td>
                    <td className="py-2 text-right text-emerald-600">{d.completed}</td>
                    <td className="py-2 text-right text-red-600">{d.highRisk}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DashSection>
        <DashSection title="AI Anomaly & Warning Trends" icon={TrendingUp}>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="anomalies" stroke="#ef4444" name="Anomalies" strokeWidth={2} />
              <Line type="monotone" dataKey="warnings" stroke="#f59e0b" name="Warnings" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </DashSection>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <MiniProjectMap projects={projects} height={360} />
        </div>
        <DashSection title="System Analytics" icon={Bot}>
          <div className="space-y-2 text-sm">
            <Row label="Total AI findings" value={findings.length} />
            <Row label="Open warnings" value={warnings.filter(w => w.status !== "resolved").length} tone="amber" />
            <Row label="Resolved warnings" value={warnings.filter(w => w.status === "resolved").length} tone="emerald" />
            <Row label="Avg fund utilization" value={`${stats.fundUtilization}%`} />
            <Row label="Avg physical progress" value={`${stats.avgProgress}%`} />
          </div>
        </DashSection>
      </div>
    </div>
  );
}

function Row({ label, value, tone }) {
  const color = tone === "amber" ? "text-amber-600" : tone === "emerald" ? "text-emerald-600" : "text-slate-800";
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-slate-50">
      <span className="text-slate-600">{label}</span>
      <span className={`font-semibold ${color}`}>{value}</span>
    </div>
  );
}