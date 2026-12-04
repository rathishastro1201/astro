import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { RiskBadge } from "@/components/Badges";
import { getDemoUser } from "@/lib/demoAuth";
import { getLocalDashboard } from "@/lib/localData";

export default function Alerts() {
  const [findings, setFindings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    (async () => {
      if (getDemoUser()) {
        const dashboard = getLocalDashboard(getDemoUser());
        setFindings(dashboard.findings);
        setNotifications(dashboard.questions.map(question => ({
          id: question.id,
          title: "AI clarification required",
          message: question.question,
          project_id: question.project_id,
          severity: question.risk_level === "HIGH" ? "critical" : "warning",
          status: "new"
        })));
        setLoading(false);
        return;
      }
      setFindings(await base44.entities.AIFinding.list("-created_date", 200));
      setNotifications(await base44.entities.Notification.list("-created_date", 100));
      setLoading(false);
    })();
  }, []);

  async function markRead(n) {
    if (n.status === "read") return;
    if (getDemoUser()) {
      setNotifications(notifications.map(x => x.id === n.id ? { ...x, status: "read" } : x));
      return;
    }
    await base44.entities.Notification.update(n.id, { status: "read" });
    setNotifications(notifications.map(x => x.id === n.id ? { ...x, status: "read" } : x));
  }

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-slate-200 border-t-cyan-600 rounded-full animate-spin" /></div>;

  const cats = ["all", "financial", "photo", "gps", "progress", "bill", "duplicate", "delay", "compliance", "material"];
  const filtered = filter === "all" ? findings : findings.filter(f => f.category === filter);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Alert Center</h1>
        <p className="text-sm text-slate-500 mt-1">{findings.length} AI alerts · {notifications.filter(n => n.status === "new").length} unread notifications</p>
      </div>

      {notifications.filter(n => n.status === "new").length > 0 && (
        <div className="bg-cyan-50 border border-cyan-200 rounded-xl p-4 space-y-2">
          <div className="text-sm font-semibold text-cyan-800">Recent Notifications</div>
          {notifications.filter(n => n.status === "new").slice(0, 4).map(n => (
            <div key={n.id} onClick={() => markRead(n)} className="flex items-start gap-2 text-sm text-cyan-900 cursor-pointer hover:bg-cyan-100 rounded p-2">
              <span className={`w-2 h-2 rounded-full mt-1.5 ${n.severity === "critical" ? "bg-red-500" : n.severity === "warning" ? "bg-amber-500" : "bg-cyan-500"}`} />
              <div className="flex-1"><div className="font-medium">{n.title}</div><div className="text-xs text-cyan-700">{n.message}</div></div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {cats.map(c => (
          <button key={c} onClick={() => setFilter(c)} className={`text-xs px-3 py-1.5 rounded-full border ${filter === c ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}>{c}</button>
        ))}
      </div>

      <div className="space-y-2">
        {filtered.map(f => (
          <div key={f.id} className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-medium uppercase text-slate-500">{f.category}</span>
                  <RiskBadge level={f.severity} />
                  <span className={`text-xs px-2 py-0.5 rounded-full ${f.status === "new" ? "bg-cyan-100 text-cyan-700" : f.status === "resolved" ? "bg-emerald-100 text-emerald-700" : f.status === "escalated" ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-600"}`}>{f.status}</span>
                </div>
                <div className="text-sm text-slate-800">{f.reason}</div>
                {f.evidence && <div className="text-xs text-slate-500 mt-1">Evidence: {f.evidence}</div>}
                <div className="text-xs text-slate-400 mt-1">{new Date(f.created_date).toLocaleString()}</div>
              </div>
              <Link to={"/projects/" + f.project_id} className="text-xs text-cyan-600 hover:underline whitespace-nowrap">View project →</Link>
            </div>
            <div className="mt-2 text-xs text-slate-600 bg-slate-50 rounded p-2">Recommended: {f.recommended_action || "Manual verification required."}</div>
          </div>
        ))}
        {filtered.length === 0 && <div className="text-sm text-slate-400 text-center py-10">No alerts in this category.</div>}
      </div>
    </div>
  );
}