import { LIFECYCLE_STAGES } from "@/lib/guardian";

// Vertical timeline of project events
export default function Timeline({ events }) {
  // events: array of { stage, date, user, status, comments }
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="text-sm font-semibold text-slate-700 mb-4">PROJECT TIMELINE</div>
      <div className="relative pl-6">
        <div className="absolute left-2 top-1 bottom-1 w-0.5 bg-slate-200" />
        {events.length === 0 && <div className="text-sm text-slate-400">No events recorded yet.</div>}
        {events.map((ev, i) => (
          <div key={i} className="relative pb-5">
            <div className={`absolute -left-[18px] w-3.5 h-3.5 rounded-full border-2 border-white ${
              ev.status === "completed" ? "bg-emerald-500" :
              ev.status === "current" ? "bg-amber-400 animate-pulse" :
              ev.status === "warning" ? "bg-red-500" : "bg-slate-300"
            }`} />
            <div className="text-sm font-medium text-slate-800">{ev.stage}</div>
            {ev.date && <div className="text-xs text-slate-500">{ev.date} {ev.user ? `· ${ev.user}` : ""}</div>}
            {ev.comments && <div className="text-xs text-slate-600 mt-1 bg-slate-50 rounded p-2">{ev.comments}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}