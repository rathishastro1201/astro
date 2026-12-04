import { Link } from "react-router-dom";
import { ClipboardCheck, Ruler, TrendingUp, FileText, Camera, Bot, Clock, ArrowUpRight } from "lucide-react";
import { useDashboard } from "@/hooks/useDashboard";
import DashHeader from "@/components/dash/DashHeader";
import StatGrid from "@/components/dash/StatGrid";
import ProjectCodeSearch from "@/components/dash/ProjectCodeSearch";
import MiniProjectMap from "@/components/dash/MiniProjectMap";
import ProjectsTable from "@/components/dash/ProjectsTable";
import DashSection from "@/components/dash/DashSection";
import LoadingDash from "@/components/dash/LoadingDash";

// PWD / Technical Officer dashboard — technical verification & inspections.
export default function PWDDashboard({ user }) {
  const { data, loading } = useDashboard(user);
  if (loading || !data) return <LoadingDash label="Loading technical overview…" />;
  const { projects, stats, findings, bills } = data;
  const inProgress = projects.filter(p => ["work_started", "in_progress", "under_review"].includes(p.status));
  const techFindings = findings.filter(f => ["material", "progress", "compliance"].includes(f.category));
  const amountMismatches = findings.filter(f => f.category === "financial");
  const pendingTech = projects.filter(p => p.status === "under_review");

  return (
    <div className="space-y-5">
      <DashHeader user={user} title="PWD / Technical Officer Dashboard" subtitle="Technical approvals & inspections" />

      <Link to="/analytics" className="flex items-center justify-between bg-cyan-50 border border-cyan-200 rounded-xl px-4 py-3 text-cyan-800 hover:bg-cyan-100 transition-colors">
        <span className="flex items-center gap-2 text-sm font-semibold"><Bot className="w-4 h-4" /> Open AI Monitoring for amount mismatches and project risk</span>
        <ArrowUpRight className="w-4 h-4" />
      </Link>

      <StatGrid stats={[
        { label: "Total Projects", value: stats.total, icon: ClipboardCheck, tone: "slate" },
        { label: "Technical Inspections", value: inProgress.length, icon: ClipboardCheck, tone: "cyan" },
        { label: "Pending Tech Verification", value: pendingTech.length, icon: Clock, tone: "amber" },
        { label: "Technical Findings", value: techFindings.length, icon: Bot, tone: "red" },
        { label: "Amount Mismatches", value: amountMismatches.length, icon: Bot, tone: "red" },
        { label: "Avg Progress", value: `${stats.avgProgress}%`, icon: TrendingUp, tone: "emerald" },
        { label: "Documents", value: bills.length, icon: FileText, tone: "indigo" },
        { label: "High-Risk", value: stats.highRisk, icon: TrendingUp, tone: "red" },
        { label: "Completed", value: stats.completed, icon: ClipboardCheck, tone: "emerald" }
      ]} />

      <ProjectCodeSearch user={user} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <DashSection title="Project Progress & Technical Status" icon={TrendingUp}>
            <ProjectsTable projects={projects} />
          </DashSection>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <DashSection title="AI Amount Mismatches" icon={Bot}>
              <div className="space-y-2">
                {amountMismatches.slice(0, 6).map((finding, index) => (
                  <div key={finding.id || index} className="text-xs p-2 bg-red-50 border border-red-100 rounded text-red-800">{finding.reason}</div>
                ))}
                {amountMismatches.length === 0 && <div className="text-sm text-slate-400">No amount mismatches detected.</div>}
              </div>
            </DashSection>
            <DashSection title="Technical Observations" icon={Bot}>
              <div className="space-y-2">
                {techFindings.slice(0, 6).map((f, i) => (
                  <div key={i} className="text-xs p-2 bg-amber-50 border border-amber-100 rounded text-amber-800">
                    <span className="font-semibold">{f.category}</span> · {f.reason}
                  </div>
                ))}
                {techFindings.length === 0 && <div className="text-sm text-slate-400">No technical observations.</div>}
              </div>
            </DashSection>
            <DashSection title="Measurements & Documents" icon={Ruler}>
              <div className="space-y-2 text-sm">
                {bills.slice(0, 6).map((b, i) => (
                  <div key={i} className="flex items-center justify-between py-1 border-b border-slate-50">
                    <span className="font-mono text-xs text-slate-600">{b.bill_number}</span>
                    <span className="text-xs text-slate-500">{b.quantity} {b.unit}</span>
                  </div>
                ))}
                {bills.length === 0 && <div className="text-sm text-slate-400">No documents.</div>}
              </div>
            </DashSection>
          </div>
        </div>
        <div className="space-y-5">
          <MiniProjectMap projects={projects} height={300} />
          <DashSection title="Site Evidence" icon={Camera}>
            <div className="text-sm text-slate-600">
              Site evidence (photos + GPS) is captured by the Project Engineer and verified under each project workspace. {projects.filter(p => p.physical_progress > 0).length} projects have evidence on record.
            </div>
          </DashSection>
        </div>
      </div>
    </div>
  );
}