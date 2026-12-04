import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { logAudit, notify } from "@/lib/guardian";
import { Loader2 } from "lucide-react";
import { getDemoUser } from "@/lib/demoAuth";
import { getLocalDashboard, getLocalReviews, saveLocalReview } from "@/lib/localData";

const DECISIONS = [
  { key: "approve_explanation", label: "Approve Explanation", tone: "emerald" },
  { key: "request_more_evidence", label: "Request More Evidence", tone: "amber" },
  { key: "keep_under_review", label: "Keep Under Review", tone: "blue" },
  { key: "escalate", label: "Escalate", tone: "red" },
  { key: "resolve_warning", label: "Resolve Warning", tone: "emerald" },
  { key: "return_to_engineer", label: "Return to Engineer", tone: "slate" },
];

const toneClass = { emerald: "bg-emerald-600 hover:bg-emerald-700", amber: "bg-amber-600 hover:bg-amber-700", blue: "bg-blue-600 hover:bg-blue-700", red: "bg-red-600 hover:bg-red-700", slate: "bg-slate-600 hover:bg-slate-700" };

export default function ReviewsTab({ project, user, onReload }) {
  const [reviews, setReviews] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [findings, setFindings] = useState([]);
  const [comments, setComments] = useState("");
  const [busy, setBusy] = useState(null);

  async function load() {
    if (getDemoUser()) {
      const dashboard = getLocalDashboard(getDemoUser());
      setReviews(getLocalReviews(project.project_code));
      setWarnings(dashboard.warnings.filter(warning => warning.project_id === project.project_code));
      setFindings(dashboard.findings.filter(finding => finding.project_id === project.project_code));
      return;
    }
    setReviews(await base44.entities.IAReview.filter({ project_id: project.project_code }));
    setWarnings(await base44.entities.Warning.filter({ project_id: project.project_code }));
    setFindings(await base44.entities.AIFinding.filter({ project_id: project.project_code }));
  }
  useEffect(() => { load(); }, [project.project_code]);

  async function decide(decision) {
    setBusy(decision);
    try {
      if (getDemoUser()) {
        saveLocalReview({
          project_id: project.project_code,
          decision,
          comments,
          reviewer_name: user?.full_name || user?.email || "Demo reviewer"
        });
        setComments("");
        await load();
        setBusy(null);
        return;
      }
      const r = await base44.entities.IAReview.create({
        project_id: project.project_code,
        decision,
        comments,
        reviewer_name: user?.full_name || user?.email || "IA"
      });
      await logAudit("ia_review", "IAReview", r.id, "IA decision: " + decision);
      await notify("ia_review", project.project_code, "IA review recorded", "IA decision: " + decision, decision === "escalate" ? "critical" : "info");
      // resolve warnings if applicable
      if (decision === "resolve_warning") {
        for (const w of warnings) {
          if (w.status !== "resolved") await base44.entities.Warning.update(w.id, { status: "resolved", resolution: comments, resolved_by: user?.full_name });
        }
        for (const f of findings) {
          if (f.status !== "resolved" && f.status !== "false_positive") await base44.entities.AIFinding.update(f.id, { status: "resolved" });
        }
        await base44.entities.Project.update(project.id, { map_status: "verified" });
      }
      if (decision === "escalate") {
        await base44.entities.Project.update(project.id, { map_status: "escalated" });
      }
      setComments("");
      await load();
      await onReload();
    } catch (e) { alert(e.message); }
    setBusy(null);
  }

  const canReview = ["IA", "SENIOR", "admin"].includes(user?.role);

  return (
    <div className="space-y-5">
      <div className="bg-slate-50 rounded-lg p-4">
        <div className="text-sm font-semibold text-slate-700 mb-1">Inspection / Review Authority</div>
        <div className="text-xs text-slate-500 mb-3">Open warnings: {warnings.filter(w => w.status !== "resolved").length} · Open findings: {findings.filter(f => f.status !== "resolved" && f.status !== "false_positive").length}</div>
        {canReview ? (
          <>
            <textarea value={comments} onChange={e => setComments(e.target.value)} rows={2} placeholder="Review comments..." className="w-full text-sm border border-slate-200 rounded-lg p-2 mb-3 outline-none focus:border-cyan-400" />
            <div className="flex flex-wrap gap-2">
              {DECISIONS.map(d => (
                <button key={d.key} onClick={() => decide(d.key)} disabled={!!busy}
                  className={`text-white text-xs font-medium rounded-lg px-3 py-2 disabled:opacity-50 ${toneClass[d.tone]}`}>
                  {busy === d.key ? <Loader2 className="w-3.5 h-3.5 animate-spin inline" /> : null} {d.label}
                </button>
              ))}
            </div>
          </>
        ) : <div className="text-xs text-slate-400">Only IA / Senior officers can record reviews.</div>}
      </div>

      <div>
        <div className="text-sm font-semibold text-slate-700 mb-3">Review History ({reviews.length})</div>
        <div className="space-y-2">
          {reviews.map(r => (
            <div key={r.id} className="border border-slate-200 rounded-lg p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-800">{r.decision.replace(/_/g, " ")}</span>
                <span className="text-xs text-slate-500">{new Date(r.created_date).toLocaleString()}</span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5">By {r.reviewer_name}</div>
              {r.comments && <div className="text-sm text-slate-600 mt-1">{r.comments}</div>}
            </div>
          ))}
          {reviews.length === 0 && <div className="text-sm text-slate-400 text-center py-4">No reviews recorded yet.</div>}
        </div>
      </div>
    </div>
  );
}