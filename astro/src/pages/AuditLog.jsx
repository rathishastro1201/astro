import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { getDemoUser } from "@/lib/demoAuth";
import { getLocalAuditLogs, getLocalBills, getLocalPhotos, getLocalQuestions, getLocalReviews } from "@/lib/localData";

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  useEffect(() => {
    (async () => {
      if (getDemoUser()) {
        const projectCode = "TN-KGI-2025-001";
        const derived = [
          ...getLocalBills(projectCode).map(bill => ({ id: `bill-${bill.id}`, action: "bill_upload", entity_type: "Bill", entity_id: bill.id, user_name: "Demo Project Engineer", user_role: "PE", details: `${bill.bill_number} uploaded (${bill.validation_status})`, created_date: bill.uploaded_at })),
          ...getLocalPhotos(projectCode).map(photo => ({ id: `photo-${photo.id}`, action: "evidence_capture", entity_type: "SitePhoto", entity_id: photo.id, user_name: "Demo Project Engineer", user_role: "PE", details: `Photo verification: ${photo.gps_status || "pending"}`, created_date: photo.captured_at })),
          ...getLocalQuestions([projectCode]).map(question => ({ id: `question-${question.id}`, action: "ai_question", entity_type: "ClarificationQuestion", entity_id: question.id, user_name: "AI Guardian", user_role: "AI", details: question.question, created_date: question.generated_date })),
          ...getLocalReviews(projectCode).map(review => ({ id: `review-${review.id}`, action: "ia_review", entity_type: "IAReview", entity_id: review.id, user_name: review.reviewer_name, user_role: "IA", details: review.decision, created_date: review.created_date })),
          ...getLocalAuditLogs()
        ].sort((a, b) => new Date(b.created_date || 0) - new Date(a.created_date || 0));
        setLogs(derived);
        setLoading(false);
        return;
      }
      setLogs(await base44.entities.AuditLog.list("-created_date", 300));
      setLoading(false);
    })();
  }, []);

  const filtered = q ? logs.filter(l => (l.action + " " + l.entity_type + " " + l.details + " " + l.user_name).toLowerCase().includes(q.toLowerCase())) : logs;

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-slate-200 border-t-cyan-600 rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Audit Log</h1>
        <p className="text-sm text-slate-500 mt-1">Complete, immutable record of all system events ({logs.length})</p>
      </div>

      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search audit events..." className="w-full max-w-md text-sm bg-white border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-cyan-400" />

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-3 font-medium">Timestamp</th>
              <th className="text-left px-4 py-3 font-medium">Action</th>
              <th className="text-left px-4 py-3 font-medium">User</th>
              <th className="text-left px-4 py-3 font-medium">Entity</th>
              <th className="text-left px-4 py-3 font-medium">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map(l => (
              <tr key={l.id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 text-xs text-slate-500 whitespace-nowrap">{new Date(l.created_date).toLocaleString()}</td>
                <td className="px-4 py-2.5"><span className="text-xs font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">{l.action}</span></td>
                <td className="px-4 py-2.5 text-slate-600">{l.user_name} <span className="text-xs text-slate-400">({l.user_role})</span></td>
                <td className="px-4 py-2.5 text-slate-600 text-xs">{l.entity_type} {l.entity_id}</td>
                <td className="px-4 py-2.5 text-slate-600 text-xs">{l.details}</td>
              </tr>
            ))}
            {filtered.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No audit records.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}