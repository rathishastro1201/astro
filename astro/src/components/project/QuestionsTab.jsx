import { useEffect, useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { logAudit, notify } from "@/lib/guardian";
import { getDemoUser } from "@/lib/demoAuth";
import { getLocalQuestions, getLocalResponses, saveLocalResponse } from "@/lib/localData";
import { Loader2, MessageSquare, Send, Upload, Paperclip } from "lucide-react";
import { RiskBadge } from "@/components/Badges";

// AI Questions tab — questions generated after bill processing. Shows the
// linked bill, AI reason, risk level, generated date, status, and the PM
// response + AI re-evaluation (RESOLVED / PARTIALLY RESOLVED / NOT RESOLVED / HIGH RISK).
const STATUS_TONE = {
  pending: "bg-amber-100 text-amber-700",
  answered: "bg-blue-100 text-blue-700",
  responded: "bg-blue-100 text-blue-700",
  under_ai_review: "bg-indigo-100 text-indigo-700",
  accepted: "bg-emerald-100 text-emerald-700",
  escalated: "bg-red-100 text-red-700",
  closed: "bg-slate-200 text-slate-700",
  resolved: "bg-emerald-100 text-emerald-700"
};
const EVAL_TONE = {
  resolved: "bg-emerald-100 text-emerald-700",
  partially_resolved: "bg-amber-100 text-amber-700",
  not_resolved: "bg-orange-100 text-orange-700",
  high_risk: "bg-red-100 text-red-700",
  pending: "bg-slate-100 text-slate-600"
};

export default function QuestionsTab({ project, user, onReload }) {
  const [questions, setQuestions] = useState([]);
  const [responses, setResponses] = useState([]);
  const [answers, setAnswers] = useState({});
  const [evidenceFiles, setEvidenceFiles] = useState({});
  const [evaluating, setEvaluating] = useState(null);
  const fileRefs = useRef({});

  async function load() {
    if (getDemoUser()) {
      setQuestions(getLocalQuestions([project.project_code]));
      setResponses(getLocalResponses(project.project_code));
      return;
    }
    try {
      setQuestions(await base44.entities.ClarificationQuestion.filter({ project_id: project.project_code }));
      setResponses(await base44.entities.ManagerResponse.filter({ project_id: project.project_code }));
    } catch { setQuestions([]); setResponses([]); }
  }
  useEffect(() => { load(); }, [project.project_code]);

  async function submitResponse(q) {
    const explanation = (answers[q.id] || "").trim();
    if (!explanation) return;
    setEvaluating(q.id);
    try {
      if (getDemoUser()) {
        const file = evidenceFiles[q.id];
        saveLocalResponse({
          project_id: project.project_code,
          question_id: q.id,
          explanation,
          evidence_urls: file ? [`local:${file.name}`] : [],
          evidence_file_name: file?.name || "",
          ai_evaluation: "pending_ia_review",
          ai_label: "Awaiting IA cross-check",
          ai_note: "The Project Engineer response and supporting document were submitted to the Implementing Agency for review.",
          submitted_by: user?.full_name || user?.email || "Project Engineer",
          submitted_role: user?.role || "PE"
        });
        setAnswers({ ...answers, [q.id]: "" });
        setEvidenceFiles({ ...evidenceFiles, [q.id]: null });
        await load();
        setEvaluating(null);
        return;
      }
      let evidence_urls = [];
      const file = evidenceFiles[q.id];
      if (file) {
        const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
        evidence_urls = [file_url];
      }
      const res = await base44.functions.invoke("aiGuardian", { action: "evaluateResponse", project_id: project.project_code, explanation, has_evidence: evidence_urls.length > 0 });
      const data = res.data;
      const resp = await base44.entities.ManagerResponse.create({
        project_id: project.project_code,
        question_id: q.id,
        explanation,
        evidence_urls,
        ai_evaluation: data.ai_evaluation,
        ai_label: data.ai_label,
        ai_note: data.ai_note
      });
      await base44.entities.ClarificationQuestion.update(q.id, { status: data.ai_evaluation === "resolved" ? "resolved" : "under_ai_review" });
      await logAudit("pm_response", "ManagerResponse", resp.id, "PM responded; AI re-evaluation: " + (data.ai_label || data.ai_evaluation));
      await notify("pm_response", project.project_code, "PM response received", "Project manager responded to a clarification question", "info");
      setAnswers({ ...answers, [q.id]: "" });
      setEvidenceFiles({ ...evidenceFiles, [q.id]: null });
      await load();
    } catch (e) { alert(e.message); }
    setEvaluating(null);
  }

  const canRespond = ["PM", "PE", "admin"].includes(user?.role);

  return (
    <div className="space-y-4">
      <div className="text-sm text-slate-500">AI clarification questions are generated automatically after a bill is uploaded and an anomaly is detected. The Project Manager responds with an explanation and supporting evidence; the AI then re-evaluates without declaring fraud.</div>
      {questions.length === 0 && <div className="text-sm text-slate-400 text-center py-6">No AI questions yet. Upload a bill to trigger OCR + AI analysis; a question appears only if an anomaly is found.</div>}
      {questions.map(q => {
        const resp = responses.find(r => r.question_id === q.id);
        return (
          <div key={q.id} className="border border-slate-200 rounded-lg p-4">
            <div className="flex items-start gap-2">
              <MessageSquare className="w-4 h-4 text-cyan-600 mt-0.5" />
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  {q.bill_id && <span className="text-xs text-slate-400">Bill {String(q.bill_id).slice(-6)}</span>}
                  {q.generated_date && <span className="text-xs text-slate-400">{new Date(q.generated_date).toLocaleString()}</span>}
                  <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_TONE[q.status] || "bg-slate-100 text-slate-600"}`}>{q.status}</span>
                  {q.risk_level && <RiskBadge level={q.risk_level} />}
                </div>
                <div className="text-sm text-slate-800">{q.question}</div>
                {q.reason && <div className="text-xs text-amber-700 mt-1">{q.reason}</div>}
                {q.evidence && <div className="text-xs text-slate-400 mt-1 font-mono truncate">Evidence: {q.evidence.slice(0, 80)}…</div>}
              </div>
            </div>

            {resp ? (
              <div className="mt-3 ml-6 bg-slate-50 rounded-lg p-3">
                <div className="text-xs text-slate-500 mb-1">{resp.submitted_role === "PE" ? "Project Engineer Response" : "Project Manager Response"}</div>
                <div className="text-sm text-slate-700">{resp.explanation}</div>
                {resp.evidence_urls?.length > 0 && (
                  <div className="mt-1 flex items-center gap-1 text-xs text-cyan-600"><Paperclip className="w-3 h-3" /> {resp.evidence_urls.length} evidence file(s)</div>
                )}
                {resp.evidence_file_name && <div className="text-xs text-slate-500 mt-1">Document: {resp.evidence_file_name}</div>}
                <div className="mt-2 flex items-center gap-2 flex-wrap">
                  <span className="text-xs text-slate-500">AI Re-evaluation:</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${EVAL_TONE[resp.ai_evaluation] || EVAL_TONE.pending}`}>{resp.ai_label || resp.ai_evaluation}</span>
                </div>
                {resp.ai_note && <div className="text-xs text-slate-500 mt-1">{resp.ai_note}</div>}
              </div>
            ) : canRespond ? (
              <div className="mt-3 ml-6 space-y-2">
                <textarea value={answers[q.id] || ""} onChange={e => setAnswers({ ...answers, [q.id]: e.target.value })} rows={3} placeholder={user?.role === "PE" ? "Explain the purpose of this bill and why the amount/document is valid..." : "Provide explanation and justification..."}
                  className="w-full text-sm border border-slate-200 rounded-lg p-2 outline-none focus:border-cyan-400" />
                <div className="flex items-center gap-2">
                  <input type="file" ref={el => fileRefs.current[q.id] = el} onChange={e => setEvidenceFiles({ ...evidenceFiles, [q.id]: e.target.files[0] })} className="hidden" />
                  <button onClick={() => fileRefs.current[q.id]?.click()} className="flex items-center gap-1.5 text-xs border border-slate-200 rounded px-2.5 py-1.5 hover:bg-slate-50">
                    <Upload className="w-3.5 h-3.5" /> {evidenceFiles[q.id] ? evidenceFiles[q.id].name : user?.role === "PE" ? "Attach supporting document" : "Attach evidence"}
                  </button>
                  <button onClick={() => submitResponse(q)} disabled={evaluating === q.id || !(answers[q.id] || "").trim()} className="flex items-center gap-2 bg-cyan-600 text-white text-sm rounded-lg px-3 py-1.5 hover:bg-cyan-700 disabled:opacity-50">
                    {evaluating === q.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Send to IA for Cross-check
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 ml-6 text-xs text-slate-400">Awaiting Project Manager response.</div>
            )}
          </div>
        );
      })}
    </div>
  );
}