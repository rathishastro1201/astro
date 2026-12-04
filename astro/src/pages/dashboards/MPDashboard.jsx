import { FolderKanban, Activity, CheckCircle2, Eye, AlertTriangle, ShieldAlert, IndianRupee, Bot } from "lucide-react";
import { useDashboard } from "@/hooks/useDashboard";
import DashHeader from "@/components/dash/DashHeader";
import StatGrid from "@/components/dash/StatGrid";
import ProjectCodeSearch from "@/components/dash/ProjectCodeSearch";
import MiniProjectMap from "@/components/dash/MiniProjectMap";
import ProjectsTable from "@/components/dash/ProjectsTable";
import DashSection from "@/components/dash/DashSection";
import LoadingDash from "@/components/dash/LoadingDash";
import { StatusBadge } from "@/components/Badges";
import { formatINR } from "@/lib/guardian";

// MP dashboard — strictly limited to the MP's parliamentary constituency.
export default function MPDashboard({ user }) {
  const { data, loading } = useDashboard(user);
  if (loading || !data) return <LoadingDash label="Loading your constituency projects…" />;
  const { projects, stats, findings, warnings } = data;
  const warningProjects = projects.filter(p => ["warning", "escalated"].includes(p.map_status));
  const highRisk = projects.filter(p => ["HIGH", "CRITICAL"].includes(p.risk_level));

  return (
    <div className="space-y-5">
      <DashHeader user={user} title="Member of Parliament Dashboard"
        subtitle={`Projects in ${user.jurisdictionValue}`} />

      <StatGrid stats={[
        { label: "Total Projects", value: stats.total, icon: FolderKanban, tone: "slate" },
        { label: "Active", value: stats.active, icon: Activity, tone: "cyan" },
        { label: "Completed", value: stats.completed, icon: CheckCircle2, tone: "emerald" },
        { label: "Under Review", value: stats.underReview, icon: Eye, tone: "indigo" },
        { label: "Warnings", value: stats.warning, icon: AlertTriangle, tone: "amber" },
        { label: "High-Risk", value: stats.highRisk, icon: ShieldAlert, tone: "red" },
        { label: "Fund Utilization", value: `${stats.fundUtilization}%`, sub: `${formatINR(stats.spent)} / ${formatINR(stats.sanctioned)}`, icon: IndianRupee, tone: "cyan" },
        { label: "Avg Progress", value: `${stats.avgProgress}%`, icon: Activity, tone: "emerald" }
      ]} />

      <ProjectCodeSearch user={user} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <DashSection title="Constituency Projects" icon={FolderKanban}>
            <ProjectsTable projects={projects} emptyLabel="No projects in your constituency." />
          </DashSection>
          <DashSection title="AI Verification Status" icon={Bot}>
            <div className="space-y-2">
              {projects.map(p => (
                <div key={p.id} className="flex items-center justify-between text-sm py-1.5 border-b border-slate-50 last:border-0">
                  <span className="font-mono text-xs text-slate-600">{p.project_code}</span>
                  <StatusBadge status={p.map_status} />
                </div>
              ))}
              {projects.length === 0 && <div className="text-sm text-slate-400">No projects.</div>}
            </div>
          </DashSection>
        </div>
        <div className="space-y-5">
          <MiniProjectMap projects={projects} height={300} />
          <DashSection title="Active Warnings" icon={AlertTriangle}>
            <div className="space-y-2">
              {warningProjects.length === 0 && highRisk.length === 0 && <div className="text-sm text-slate-400">No active warnings.</div>}
              {warningProjects.map(p => (
                <div key={p.id} className="text-xs p-2 bg-amber-50 border border-amber-100 rounded">
                  <div className="font-mono font-semibold text-amber-800">{p.project_code}</div>
                  <div className="text-amber-700">{p.name}</div>
                </div>
              ))}
              {highRisk.filter(p => !warningProjects.includes(p)).map(p => (
                <div key={p.id} className="text-xs p-2 bg-red-50 border border-red-100 rounded">
                  <div className="font-mono font-semibold text-red-800">{p.project_code}</div>
                  <div className="text-red-700">{p.name} · {p.risk_level}</div>
                </div>
              ))}
            </div>
          </DashSection>
        </div>
      </div>
    </div>
  );
}