import { Check } from "lucide-react";

// Interactive lifecycle flowchart for a single project.
// Stages match the mandated flow: Recommendation → ... → Final Authority Review.
const STAGES = [
  "Project Recommendation", "Approval", "Technical Sanction", "Fund Release",
  "Work Started", "Progress", "Bill Upload", "AI Verification",
  "Clarification", "IA Review", "Completion", "Final AI Audit", "Final Authority Review"
];

// Map a project's stored status to a position in the 13-stage flow.
export function statusToFlowIndex(project) {
  const s = project?.status || "created";
  const map = {
    created: 0, recommended: 0, approved: 1, sanctioned: 2, fund_released: 3,
    work_started: 4, in_progress: 5, under_review: 7, completed: 11
  };
  let idx = map[s] ?? 0;
  // Completed projects that passed final audit/review reach the end.
  if (s === "completed") {
    idx = (project?.current_stage === "Final Report") ? 12 : 11;
  }
  // Projects under AI review with clarification questions are at the clarification step.
  if (s === "under_review" && project?.map_status === "clarification") idx = 8;
  return idx;
}

export default function ProjectFlowChart({ project, compact }) {
  const current = statusToFlowIndex(project);
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="text-sm font-semibold text-slate-700 mb-4">PROJECT FLOWCHART — LIFECYCLE</div>
      <div className="flex items-center gap-1 overflow-x-auto pb-2">
        {STAGES.map((stage, i) => {
          const done = i < current;
          const isCurrent = i === current;
          const upcoming = i > current;
          return (
            <div key={stage} className="flex items-center flex-shrink-0">
              <div className="flex flex-col items-center w-24">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold border-2 ${
                  done ? "bg-emerald-500 text-white border-emerald-500" :
                  isCurrent ? "bg-cyan-500 text-white border-cyan-500 animate-pulse" :
                  "bg-white text-slate-400 border-slate-300"
                }`}>
                  {done ? <Check className="w-3.5 h-3.5" /> : i + 1}
                </div>
                <div className={`text-[10px] mt-1.5 text-center leading-tight ${
                  done ? "text-emerald-600" : isCurrent ? "text-cyan-700 font-semibold" : "text-slate-400"
                }`}>{stage}</div>
              </div>
              {i < STAGES.length - 1 && <div className={`w-5 h-0.5 ${done ? "bg-emerald-400" : "bg-slate-200"}`} />}
            </div>
          );
        })}
      </div>
      {!compact && (
        <div className="mt-3 text-xs text-slate-500">
          Current stage: <span className="font-semibold text-slate-700">{STAGES[current]}</span>
        </div>
      )}
    </div>
  );
}