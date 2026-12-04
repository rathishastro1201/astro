import { FolderKanban, Activity, CheckCircle2, Clock, AlertTriangle, ShieldAlert, Bot, Map } from "lucide-react";
import { useDashboard } from "@/hooks/useDashboard";
import DashHeader from "@/components/dash/DashHeader";
import StatGrid from "@/components/dash/StatGrid";
import ProjectCodeSearch from "@/components/dash/ProjectCodeSearch";
import MiniProjectMap from "@/components/dash/MiniProjectMap";
import ProjectsTable from "@/components/dash/ProjectsTable";
import DashSection from "@/components/dash/DashSection";
import LoadingDash from "@/components/dash/LoadingDash";
import { StatusBadge } from "@/components/Badges";

// District Authority dashboard — strictly limited to the assigned district.
export default function DADashboard({ user }) {
  const { data, loading } = useDashboard(user);
  if (loading || !data) return <LoadingDash label="Loading district projects…" />;
  const { projects, stats, findings, bills } = data;
  const pending = projects.filter(p => ["work_started", "in_progress"].includes(p.status)).length;
  const billVerified = bills.filter(b => b.validation_status === "valid" || b.validation_status === "verified").length;
  const billFlagged = bills.filter(b => ["calculation_mismatch", "duplicate", "invalid_document"].includes(b.validation_status)).length;

  return (
    <div className="space-y-5">
      <DashHeader user={user} title="District Authority Dashboard" subtitle={`Projects in ${user.jurisdictionValue}`} />

      <StatGrid stats={[
        { label: "District Projects", value: stats.total, icon: FolderKanban, tone: "slate" },
        { label: "Active", value: stats.active, icon: Activity, tone: "cyan" },
        { label: "Completed", value: stats.completed, icon: CheckCircle2, tone: "emerald" },
        { label: "Pending", value: pending, icon: Clock, tone: "indigo" },
        { label: "Warnings", value: stats.warning, icon: AlertTriangle, tone: "amber" },
        { label: "High-Risk", value: stats.highRisk, icon: ShieldAlert, tone: "red" },
        { label: "Bills Verified", value: billVerified, icon: CheckCircle2, tone: "emerald" },
        { label: "Bills Flagged", value: billFlagged, icon: AlertTriangle, tone: "amber" }
      ]} />

      <ProjectCodeSearch user={user} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <DashSection title="District Projects" icon={FolderKanban}>
            <ProjectsTable projects={projects} emptyLabel="No projects in your district." />
          </DashSection>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <DashSection title="Inspection Status" icon={Map}>
              <div className="space-y-2 text-sm">
                {projects.map(p => (
                  <div key={p.id} className="flex items-center justify-between py-1 border-b border-slate-50">
                    <span className="font-mono text-xs text-slate-600">{p.project_code}</span>
                    <StatusBadge status={p.map_status} />
                  </div>
                ))}
                {projects.length === 0 && <div className="text-sm text-slate-400">No projects.</div>}
              </div>
            </DashSection>
            <DashSection title="AI Alerts" icon={Bot}>
              <div className="space-y-2">
                {findings.slice(0, 6).map((f, i) => (
                  <div key={i} className="text-xs p-2 bg-amber-50 border border-amber-100 rounded">
                    <span className="font-medium text-amber-800">{f.category}</span> · {f.reason}
                  </div>
                ))}
                {findings.length === 0 && <div className="text-sm text-slate-400">No AI alerts.</div>}
              </div>
            </DashSection>
          </div>
        </div>
        <div className="space-y-5">
          <MiniProjectMap projects={projects} height={300} />
          <DashSection title="Bill Verification" icon={CheckCircle2}>
            <div className="space-y-2 text-sm">
              <Row label="Bills verified" value={billVerified} tone="emerald" />
              <Row label="Bills flagged" value={billFlagged} tone="amber" />
              <Row label="Total bills" value={bills.length} />
            </div>
          </DashSection>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, tone }) {
  const color = tone === "emerald" ? "text-emerald-600" : tone === "amber" ? "text-amber-600" : "text-slate-800";
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-slate-50">
      <span className="text-slate-600">{label}</span>
      <span className={`font-semibold ${color}`}>{value}</span>
    </div>
  );
}