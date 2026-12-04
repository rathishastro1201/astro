import { STAGE_SHORT } from "@/lib/guardian";

// Visual project flow showing lifecycle progress
export default function ProjectFlow({ project }) {
  // map project status to completed stages
  const order = ["recommended", "approved", "sanctioned", "fund_released", "work_started", "in_progress", "under_review", "completed"];
  const labels = ["Recommendation", "Approval", "Sanction", "Fund Release", "Work Started", "Progress", "AI Verification", "IA Review", "Completion"];
  const idx = order.indexOf(project.status);
  const completedCount = idx < 0 ? 0 : idx + 1;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="text-sm font-semibold text-slate-700 mb-4">PROJECT FLOW</div>
      <div className="flex items-center gap-1 overflow-x-auto pb-2">
        {labels.map((label, i) => {
          const done = i < completedCount;
          const current = i === completedCount;
          return (
            <div key={label} className="flex items-center flex-shrink-0">
              <div className="flex flex-col items-center w-20">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 ${
                  done ? "bg-emerald-500 text-white border-emerald-500" :
                  current ? "bg-amber-400 text-white border-amber-400 animate-pulse" :
                  "bg-white text-slate-400 border-slate-300"
                }`}>
                  {done ? "✓" : i + 1}
                </div>
                <div className={`text-[10px] mt-1.5 text-center leading-tight ${done ? "text-emerald-600" : current ? "text-amber-600 font-medium" : "text-slate-400"}`}>{label}</div>
              </div>
              {i < labels.length - 1 && <div className={`w-6 h-0.5 ${done ? "bg-emerald-400" : "bg-slate-200"}`} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}