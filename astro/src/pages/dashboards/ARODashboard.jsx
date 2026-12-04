import { ClipboardList, Bot, FileText, ShieldAlert, TrendingUp, GitBranch, FileCheck, ShieldCheck } from "lucide-react";
import { useDashboard } from "@/hooks/useDashboard";
import DashHeader from "@/components/dash/DashHeader";
import StatGrid from "@/components/dash/StatGrid";
import ProjectCodeSearch from "@/components/dash/ProjectCodeSearch";
import MiniProjectMap from "@/components/dash/MiniProjectMap";
import ProjectsTable from "@/components/dash/ProjectsTable";
import DashSection from "@/components/dash/DashSection";
import LoadingDash from "@/components/dash/LoadingDash";
import { RiskBadge, StatusBadge } from "@/components/Badges";

// Authorized Reviewing Officer dashboard — review queue with full audit history preserved.
export default function ARODashboard({ user }) {
  const { data, loading } = useDashboard(user);
  if (loading || !data) return <LoadingDash label="Loading review queue…" />;
  const { projects, stats, findings, warnings, bills } = data;
  const awaiting = projects.filter(p => p.status === "under_review" || ["warning", "clarification"].includes(p.map_status));

  return (
    <div className="space-y-5">
      <DashHeader user={user} title="Authorized Reviewing Officer Dashboard" subtitle="Review & audit (full history preserved)" />

      <StatGrid stats={[
        { label: "Projects Awaiting Review", value: awaiting.length, icon: ClipboardList, tone: "amber" },
        { label: "Total Projects", value: stats.total, icon: ClipboardList, tone: "slate" },
        { label: "AI Findings", value: findings.length, icon: Bot, tone: "red" },
        { label: "Bills Verified", value: bills.filter(b => b.validation_status === "valid" || b.validation_status === "verified").length, icon: FileText, tone: "indigo" },
        { label: "Open Warnings", value: warnings.filter(w => w.status !== "resolved").length, icon: ShieldAlert, tone: "amber" },
        { label: "High-Risk", value: stats.highRisk, icon: TrendingUp, tone: "red" },
        { label: "Completed", value: stats.completed, icon: FileCheck, tone: "emerald" },
        { label: "Avg Risk Score", value: Math.round(projects.reduce((s, p) => s + (p.risk_score || 0), 0) / (projects.length || 1)), icon: ShieldCheck, tone: "slate" }
      ]} />

      <ProjectCodeSearch user={user} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <DashSection title="Projects Awaiting Review" icon={ClipboardList}>
            <div className="space-y-2">
              {awaiting.length === 0 && <div className="text-sm text-slate-400">Nothing awaiting review.</div>}
              {awaiting.map(p => (
                <div key={p.id} className="flex items-center justify-between p-2.5 border border-slate-200 rounded-lg">
                  <div>
                    <div className="font-mono text-xs font-semibold text-cyan-700">{p.project_code}</div>
                    <div className="text-sm text-slate-800">{p.name}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={p.map_status} />
                    <RiskBadge level={p.risk_level} score={p.risk_score} />
                  </div>
                </div>
              ))}
            </div>
          </DashSection>
          <DashSection title="All Projects" icon={GitBranch}>
            <ProjectsTable projects={projects} />
          </DashSection>
        </div>
        <div className="space-y-5">
          <MiniProjectMap projects={projects} height={300} />
          <DashSection title="Warning History" icon={ShieldAlert}>
            <div className="space-y-2">
              {warnings.slice(0, 6).map((w, i) => (
                <div key={i} className="text-xs p-2 bg-slate-50 border border-slate-200 rounded">
                  <span className="font-mono font-semibold text-slate-700">{w.project_id}</span> · <span className="text-slate-600">{w.status}</span>
                  {w.resolution && <div className="text-slate-500 mt-0.5">Resolved: {w.resolution}</div>}
                </div>
              ))}
              {warnings.length === 0 && <div className="text-sm text-slate-400">No warnings on record.</div>}
            </div>
          </DashSection>
        </div>
      </div>
    </div>
  );
}