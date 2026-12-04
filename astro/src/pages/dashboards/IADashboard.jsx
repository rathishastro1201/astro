import { useState } from "react";
import { FolderKanban, Clock, Bot, FileText, MessageSquare, AlertTriangle, ShieldCheck, ClipboardList, Upload } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useDashboard } from "@/hooks/useDashboard";
import { useCurrentUser } from "@/lib/demoAuth";
import DashHeader from "@/components/dash/DashHeader";
import StatGrid from "@/components/dash/StatGrid";
import ProjectCodeSearch from "@/components/dash/ProjectCodeSearch";
import ProjectsTable from "@/components/dash/ProjectsTable";
import DashSection from "@/components/dash/DashSection";
import LoadingDash from "@/components/dash/LoadingDash";
import { logAudit, notify } from "@/lib/guardian";
import { getDemoUser } from "@/lib/demoAuth";
import { getLocalResponses } from "@/lib/localData";

const DECISIONS = [
  { key: "approve_explanation", label: "Approve Explanation", tone: "emerald" },
  { key: "request_more_evidence", label: "Request More Evidence", tone: "amber" },
  { key: "keep_under_review", label: "Keep Under Review", tone: "slate" },
  { key: "escalate", label: "Escalate", tone: "red" },
  { key: "resolve_warning", label: "Resolve Warning", tone: "emerald" },
  { key: "return_to_engineer", label: "Return to Engineer", tone: "indigo" }
];

// Implementing Agency dashboard — assigned projects + verification actions.
export default function IADashboard({ user }) {
  const { data, loading } = useDashboard(user);
  if (loading || !data) return <LoadingDash label="Loading IA queue…" />;
  const { projects, findings, warnings, questions, bills } = data;
  const pendingVerification = projects.filter(p => p.status === "under_review" || p.map_status === "under_review");
  const billsReview = bills.filter(b => b.validation_status !== "valid" && b.validation_status !== "verified");
  const openWarnings = warnings.filter(w => w.status === "new" || w.status === "under_review");
  const engineerResponses = getDemoUser() ? projects.flatMap(project => getLocalResponses(project.project_code)) : [];

  return (
    <div className="space-y-5">
      <DashHeader user={user} title="Implementing Agency Dashboard" subtitle="Verification & review queue" />

      <StatGrid stats={[
        { label: "Assigned Projects", value: projects.length, icon: FolderKanban, tone: "slate" },
        { label: "Pending Verification", value: pendingVerification.length, icon: Clock, tone: "amber" },
        { label: "AI Findings", value: findings.length, icon: Bot, tone: "red" },
        { label: "Bills to Review", value: billsReview.length, icon: FileText, tone: "indigo" },
        { label: "Clarifications", value: questions.filter(q => q.status === "pending").length, icon: MessageSquare, tone: "cyan" },
        { label: "Warning Cases", value: openWarnings.length, icon: AlertTriangle, tone: "amber" },
        { label: "Evidence Submitted", value: projects.filter(p => p.physical_progress > 0).length, icon: Upload, tone: "emerald" },
        { label: "Awaiting Decision", value: pendingVerification.length, icon: ClipboardList, tone: "slate" }
      ]} />

      <ProjectCodeSearch user={user} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <DashSection title="Projects Awaiting IA Decision" icon={ClipboardList}>
            <div className="space-y-3">
              {pendingVerification.length === 0 && <div className="text-sm text-slate-400">No projects awaiting decision.</div>}
              {pendingVerification.map(p => (
                <IADecisionCard key={p.id} project={p} findings={findings.filter(f => f.project_id === p.project_code)} user={user} />
              ))}
            </div>
          </DashSection>
          <DashSection title="Assigned Projects" icon={FolderKanban}>
            <ProjectsTable projects={projects} emptyLabel="No projects assigned to you." />
          </DashSection>
          {getDemoUser() && (
            <DashSection title="Engineer Answers Awaiting Cross-check" icon={MessageSquare}>
              <div className="space-y-2">
                {engineerResponses.length === 0 && <div className="text-sm text-slate-400">No engineer answers submitted yet.</div>}
                {engineerResponses.map(response => (
                  <div key={response.id} className="border border-cyan-100 bg-cyan-50 rounded-lg p-3 text-sm">
                    <div className="text-xs font-mono text-cyan-700">{response.project_id}</div>
                    <div className="text-slate-800 mt-1">{response.explanation}</div>
                    {response.evidence_file_name && <div className="text-xs text-slate-500 mt-1">Supporting document: {response.evidence_file_name}</div>}
                    <div className="text-xs text-amber-700 mt-2 font-medium">{response.ai_label || "Awaiting IA cross-check"}</div>
                  </div>
                ))}
              </div>
            </DashSection>
          )}
        </div>
        <div className="space-y-5">
          <DashSection title="Open Warnings" icon={AlertTriangle}>
            <div className="space-y-2">
              {openWarnings.length === 0 && <div className="text-sm text-slate-400">No open warnings.</div>}
              {openWarnings.slice(0, 6).map((w, i) => (
                <div key={i} className="text-xs p-2 bg-amber-50 border border-amber-100 rounded">
                  <span className="font-mono font-semibold text-amber-800">{w.project_id}</span> · {w.status}
                </div>
              ))}
            </div>
          </DashSection>
          <DashSection title="Recent AI Findings" icon={Bot}>
            <div className="space-y-2">
              {findings.slice(0, 6).map((f, i) => (
                <div key={i} className="text-xs p-2 bg-red-50 border border-red-100 rounded text-red-700">
                  <span className="font-semibold">{f.category}</span> · {f.reason}
                </div>
              ))}
              {findings.length === 0 && <div className="text-sm text-slate-400">No findings.</div>}
            </div>
          </DashSection>
        </div>
      </div>
    </div>
  );
}

function IADecisionCard({ project, findings, user }) {
  const [comments, setComments] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null);

  async function decide(decision) {
    setSubmitting(true);
    try {
      await base44.entities.IAReview.create({
        project_id: project.project_code,
        decision,
        comments,
        reviewer_name: user.full_name || user.email
      });
      await logAudit("ia_review", "IAReview", project.project_code, `IA decision: ${decision}`);
      await notify("ia_review", project.project_code, "IA review recorded", `Decision: ${decision}`, "info");
      setDone(decision);
    } catch (e) {
      // surface error silently in prototype
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="border border-slate-200 rounded-lg p-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="font-mono text-xs font-semibold text-cyan-700">{project.project_code}</div>
          <div className="text-sm font-medium text-slate-800">{project.name}</div>
        </div>
        <span className="text-xs text-slate-500">{findings.length} findings</span>
      </div>
      {findings.length > 0 && (
        <div className="mt-2 text-xs text-amber-700 bg-amber-50 p-2 rounded">{findings[0].reason}</div>
      )}
      <textarea value={comments} onChange={e => setComments(e.target.value)} placeholder="Review comments…"
        className="w-full mt-2 text-sm p-2 border border-slate-200 rounded resize-none" rows={2} />
      <div className="flex flex-wrap gap-1.5 mt-2">
        {DECISIONS.map(d => (
          <button key={d.key} disabled={submitting || done} onClick={() => decide(d.key)}
            className={`text-xs px-2.5 py-1.5 rounded font-medium border disabled:opacity-50 ${toneClasses(d.tone)}`}>
            {d.label}
          </button>
        ))}
      </div>
      {done && <div className="text-xs text-emerald-600 mt-2 flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" /> Decision "{done}" recorded.</div>}
    </div>
  );
}

function toneClasses(tone) {
  return {
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
    amber: "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100",
    red: "bg-red-50 text-red-700 border-red-200 hover:bg-red-100",
    indigo: "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100",
    slate: "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
  }[tone];
}