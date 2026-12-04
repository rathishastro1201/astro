import { useState, useEffect } from "react";
import { useCurrentUser } from "@/lib/demoAuth";
import { base44 } from "@/api/base44Client";
import { fetchDashboard } from "@/lib/dashboardData";
import { MessageSquare, Loader2, ShieldAlert, Filter } from "lucide-react";
import { RiskBadge } from "@/components/Badges";
import { getDemoUser } from "@/lib/demoAuth";
import { getLocalQuestions } from "@/lib/localData";

// Dedicated AI Questions page — lists every AI clarification question across
// the caller's permitted projects (server-scoped via guardianData), with the
// linked bill, generated reason, risk level, status, and PM response + AI
// re-evaluation. Questions only appear after bill processing.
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

export default function AIQuestions() {
  const user = useCurrentUser();
  const [questions, setQuestions] = useState([]);
  const [responses, setResponses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    (async () => {
      if (!user) return;
      try {
        const dash = await fetchDashboard(user);
        const codes = (dash.projects || []).map(p => p.project_code);
        if (!codes.length) { setLoading(false); return; }
        if (getDemoUser()) {
          setQuestions(getLocalQuestions(codes));
          setLoading(false);
          return;
        }
        const allQ = await base44.entities.ClarificationQuestion.list("-created_date", 500);
        const scoped = allQ.filter(q => codes.includes(q.project_id));
        const allR = await base44.entities.ManagerResponse.list("-created_date", 500);
        setQuestions(scoped);
        setResponses(allR.filter(r => codes.includes(r.project_id)));
      } catch { setQuestions([]); }
      setLoading(false);
    })();
  }, [user]);

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-slate-200 border-t-cyan-600 rounded-full animate-spin" /></div>;

  const filtered = filter === "all" ? questions : questions.filter(q => q.status === filter);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">AI Questions</h1>
        <p className="text-sm text-slate-500 mt-1">AI clarification questions are generated automatically after bill processing when an anomaly is detected. A Project Manager responds, and the AI re-evaluates.</p>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <Filter className="w-4 h-4 text-slate-400" />
        {["all", "pending", "answered", "under_ai_review", "escalated", "resolved"].map(f => (
          <button key={f} onClick={() => setFilter(f)} className={`text-xs px-3 py-1.5 rounded-full border ${filter === f ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}>{f === "all" ? "All" : f.replace(/_/g, " ")}</button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <MessageSquare className="w-10 h-10 mx-auto mb-3 text-slate-300" />
          <div className="text-sm">No AI questions yet. Questions are generated after a bill is uploaded and an anomaly is detected.</div>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(q => {
            const resp = responses.find(r => r.question_id === q.id);
            return (
              <div key={q.id} className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="font-mono text-xs text-slate-500">{q.project_id}</span>
                      {q.bill_id && <span className="text-xs text-slate-400">· Bill {q.bill_id.slice(-6)}</span>}
                      {q.generated_date && <span className="text-xs text-slate-400">· {new Date(q.generated_date).toLocaleDateString()}</span>}
                      <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_TONE[q.status] || "bg-slate-100 text-slate-600"}`}>{q.status}</span>
                      <RiskBadge level={q.risk_level || "MEDIUM"} />
                    </div>
                    <div className="text-sm text-slate-800 mt-1">{q.question}</div>
                    {q.reason && <div className="text-xs text-amber-700 mt-1.5 flex items-start gap-1.5"><ShieldAlert className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />{q.reason}</div>}
                  </div>
                </div>
                {resp && (
                  <div className="mt-3 ml-1 bg-slate-50 rounded-lg p-3 border-l-2 border-cyan-300">
                    <div className="text-xs text-slate-500 mb-1">Project Manager Response</div>
                    <div className="text-sm text-slate-700">{resp.explanation}</div>
                    <div className="mt-2 flex items-center gap-2 flex-wrap">
                      <span className="text-xs text-slate-500">AI Re-evaluation:</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${resp.ai_evaluation === "resolved" ? "bg-emerald-100 text-emerald-700" : resp.ai_evaluation === "high_risk" ? "bg-red-100 text-red-700" : resp.ai_evaluation === "not_resolved" ? "bg-orange-100 text-orange-700" : "bg-amber-100 text-amber-700"}`}>{resp.ai_label || resp.ai_evaluation}</span>
                    </div>
                    {resp.ai_note && <div className="text-xs text-slate-500 mt-1">{resp.ai_note}</div>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}