import { Upload, FileText, Image, Camera, Bot, MessageSquare, GitBranch, Eye } from "lucide-react";
import { Link } from "react-router-dom";
import { useDashboard } from "@/hooks/useDashboard";
import DashHeader from "@/components/dash/DashHeader";
import StatGrid from "@/components/dash/StatGrid";
import ProjectCodeSearch from "@/components/dash/ProjectCodeSearch";
import ProjectsTable from "@/components/dash/ProjectsTable";
import DashSection from "@/components/dash/DashSection";
import LoadingDash from "@/components/dash/LoadingDash";

// Project Engineer dashboard — assigned projects + upload actions.
export default function PEDashboard({ user }) {
  const { data, loading } = useDashboard(user);
  if (loading || !data) return <LoadingDash label="Loading your assigned projects…" />;
  const { projects, stats, findings, questions, bills } = data;
  const pendingQuestions = questions.filter(q => q.status === "pending");

  return (
    <div className="space-y-5">
      <DashHeader user={user} title="Project Engineer Dashboard" subtitle="Upload evidence & respond to AI clarifications" />

      <StatGrid stats={[
        { label: "Assigned Projects", value: projects.length, icon: FileText, tone: "slate" },
        { label: "Bills Uploaded", value: bills.length, icon: FileText, tone: "indigo" },
        { label: "AI Findings", value: findings.length, icon: Bot, tone: "red" },
        { label: "Pending Clarifications", value: pendingQuestions.length, icon: MessageSquare, tone: "amber" },
        { label: "Avg Progress", value: `${stats.avgProgress}%`, icon: GitBranch, tone: "emerald" },
        { label: "High-Risk", value: stats.highRisk, icon: Bot, tone: "red" }
      ]} />

      <ProjectCodeSearch user={user} />

      <DashSection title="Upload & Project Actions" icon={Upload}>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {projects.length === 0 && <div className="text-sm text-slate-400 col-span-full">No projects assigned to you.</div>}
          {projects.map(p => (
            <Link key={p.id} to={`/projects/${p.project_code}`}
              className="border border-slate-200 rounded-lg p-3 hover:border-cyan-400 hover:shadow-sm transition-all">
              <div className="font-mono text-xs text-cyan-700 font-semibold">{p.project_code}</div>
              <div className="text-sm font-medium text-slate-800 truncate">{p.name}</div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                <Action icon={FileText} label="Bill" />
                <Action icon={Image} label="Photo" />
                <Action icon={GitBranch} label="Progress" />
                <Action icon={Eye} label="AI" />
              </div>
            </Link>
          ))}
        </div>
        <div className="mt-3 text-xs text-slate-500 flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5" /> Tap a project to upload bills, invoices, progress, photos & supporting documents. The AI verifies document quality, runs OCR, and generates clarification questions if anomalies are detected.
        </div>
      </DashSection>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DashSection title="AI Verification Status" icon={Bot}>
          <div className="space-y-2">
            {findings.slice(0, 6).map((f, i) => (
              <div key={i} className="text-xs p-2 bg-amber-50 border border-amber-100 rounded">
                <span className="font-medium text-amber-800">{f.category}</span> · {f.reason}
              </div>
            ))}
            {findings.length === 0 && <div className="text-sm text-slate-400">No AI findings on your projects.</div>}
          </div>
        </DashSection>
        <DashSection title="Clarifications Awaiting Response" icon={MessageSquare}>
          <div className="space-y-2">
            {pendingQuestions.length === 0 && <div className="text-sm text-slate-400">No pending clarifications.</div>}
            {pendingQuestions.map((q, i) => (
              <Link key={i} to={`/projects/${q.project_id}`} className="block text-xs p-2 bg-cyan-50 border border-cyan-100 rounded hover:bg-cyan-100">
                <span className="font-mono font-semibold text-cyan-700">{q.project_id}</span>
                <div className="text-slate-700 mt-0.5">{q.question}</div>
              </Link>
            ))}
          </div>
        </DashSection>
      </div>

      <DashSection title="Assigned Projects" icon={FileText}>
        <ProjectsTable projects={projects} emptyLabel="No projects assigned to you." />
      </DashSection>
    </div>
  );
}

function Action({ icon: Icon, label }) {
  return (
    <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 bg-slate-50 px-1.5 py-0.5 rounded">
      <Icon className="w-3 h-3" /> {label}
    </span>
  );
}