import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { formatINR } from "@/lib/guardian";
import {
  computeFeasibility, withLandProvisional, assessLandStatus, landStatusLabel, landStatusTone,
  financialStatusLabel, financialStatusTone, suitabilityLabel, buildExceedsExplanation
} from "@/lib/feasibility";
import { CheckCircle2, AlertTriangle, Circle, MapPin, Wallet, TrendingUp, FileSearch, ShieldAlert } from "lucide-react";

// Project Blueprint — visual end-to-end status from land/site verification through
// financial feasibility and expected completion. Shown on the Project Detail page.
export default function ProjectBlueprint({ project }) {
  const [photos, setPhotos] = useState([]);
  const [bills, setBills] = useState([]);

  useEffect(() => {
    (async () => {
      try { setPhotos(await base44.entities.SitePhoto.filter({ project_id: project.project_code })); } catch { setPhotos([]); }
      try { setBills(await base44.entities.Bill.filter({ project_id: project.project_code })); } catch { setBills([]); }
    })();
  }, [project.project_code]);

  const landStatus = assessLandStatus(project, photos);
  const base = computeFeasibility(project);
  const f = withLandProvisional(base, landStatus);
  const exceeds = f.financialStatus === "EXCEEDS_SANCTION";
  const explanation = exceeds ? buildExceedsExplanation(project, f) : null;

  // Blueprint stages with status
  const stages = [
    { label: "Project", detail: project.name, icon: CheckCircle2, tone: "ok", status: "Verified" },
    { label: "Land / Site Verification", detail: landStatusLabel(landStatus), icon: stageIcon(landStatus), tone: stageTone(landStatus), status: landStatusLabel(landStatus) },
    { label: "Technical Feasibility", detail: project.sanctioned_amount ? "Feasible" : "Pending", icon: project.sanctioned_amount ? CheckCircle2 : Circle, tone: project.sanctioned_amount ? "ok" : "pending", status: project.sanctioned_amount ? "Feasible" : "Pending" },
    { label: "Sanction", detail: project.sanctioned_amount ? formatINR(project.sanctioned_amount) : "—", icon: project.sanctioned_amount ? CheckCircle2 : Circle, tone: project.sanctioned_amount ? "ok" : "pending", status: project.sanctioned_amount ? "Sanctioned" : "Pending" },
    { label: "Work Started", detail: workStarted(project) ? "Started" : "Not Started", icon: workStarted(project) ? CheckCircle2 : Circle, tone: workStarted(project) ? "ok" : "pending", status: workStarted(project) ? "Started" : "Pending" },
    { label: "Progress", detail: f.completionPct + "%", icon: f.completionPct > 0 ? TrendingUp : Circle, tone: "ok", status: f.completionPct + "%" },
    { label: "Bills / Expenditure", detail: formatINR(f.spent), icon: f.spent > 0 ? Wallet : Circle, tone: f.spent > project.sanctioned_amount * 0.9 ? "warn" : "ok", status: formatINR(f.spent) },
    { label: "Estimated Completion", detail: f.completionCost != null ? formatINR(f.completionCost) : "Insufficient data", icon: f.completionCost != null ? Wallet : Circle, tone: f.completionCost != null ? (exceeds ? "warn" : "ok") : "pending", status: f.completionCost != null ? formatINR(f.completionCost) : "—" },
    { label: "Financial Feasibility", detail: financialStatusLabel(f.financialStatus), icon: finIcon(f.financialStatus), tone: finTone(f.financialStatus), status: financialStatusLabel(f.financialStatus) },
    { label: "Expected Completion", detail: project.completion_date || "Forecast", icon: project.completion_date ? CheckCircle2 : Circle, tone: "ok", status: project.completion_date || "—" }
  ];

  return (
    <div className="space-y-5">
      {/* Land & Site Status block */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2"><MapPin className="w-4 h-4 text-cyan-600" /> Land & Site Status</div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatusItem label="Land Status" value={landStatusLabel(landStatus)} tone={landStatusTone(landStatus)} />
          <StatusItem label="GPS Status" value={gpsLabel(photos)} tone={gpsTone(photos)} />
          <StatusItem label="Site Evidence" value={photos.length ? `${photos.length} photo(s)` : "None"} tone={photos.length ? "bg-emerald-100 text-emerald-700 border-emerald-200" : "bg-amber-100 text-amber-700 border-amber-200"} />
          <StatusItem label="Technical Feasibility" value={project.sanctioned_amount ? "Verified" : "Pending"} tone={project.sanctioned_amount ? "bg-emerald-100 text-emerald-700 border-emerald-200" : "bg-amber-100 text-amber-700 border-amber-200"} />
        </div>
        {f.provisional && (
          <div className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
            Financial completion estimate is provisional because site/land verification is pending or progress data is insufficient.
          </div>
        )}
      </div>

      {/* Visual blueprint timeline */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="text-sm font-semibold text-slate-700 mb-4">PROJECT BLUEPRINT</div>
        <div className="space-y-0">
          {stages.map((s, i) => {
            const Icon = s.icon;
            return (
              <div key={s.label} className="flex items-start gap-3">
                <div className="flex flex-col items-center">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center border-2 ${toneClasses(s.tone)}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  {i < stages.length - 1 && <div className="w-0.5 h-6 bg-slate-200" />}
                </div>
                <div className="pb-6 flex-1 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium text-slate-800">{s.label}</div>
                    <div className="text-xs text-slate-500">{s.detail}</div>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full border ${toneClasses(s.tone)}`}>{s.status}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Financial blueprint card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="text-sm font-semibold text-slate-700 mb-3">PROJECT FINANCIAL BLUEPRINT</div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
          <Field label="Sanction Amount" value={formatINR(f.sanctioned)} />
          <Field label="Amount Spent" value={formatINR(f.spent)} />
          <Field label="Remaining Amount" value={formatINR(f.remaining)} />
          <Field label="Work Completed" value={f.completionPct + "%"} />
          <Field label="Remaining Work" value={f.remainingWorkPct + "%"} />
          <Field label="Estimated Completion" value={f.completionCost != null ? formatINR(f.completionCost) : "Insufficient data"} />
        </div>
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Sanction Suitability:</span>
            <span className={`text-xs px-2.5 py-1 rounded-full border ${financialStatusTone(f.financialStatus)}`}>{suitabilityLabel(f.sanctionSuitability)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Completion Forecast:</span>
            <span className={`text-xs px-2.5 py-1 rounded-full border ${financialStatusTone(f.financialStatus)}`}>{financialStatusLabel(f.financialStatus)}</span>
          </div>
          {f.provisional && <span className="text-xs text-amber-700">· Provisional</span>}
        </div>
      </div>

      {/* AI explanation for exceeds-sanction projects */}
      {explanation && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-2">
            <ShieldAlert className="w-5 h-5 text-red-600" />
            <div className="text-sm font-semibold text-red-800">AI FINANCIAL ANALYSIS — {explanation.label}</div>
          </div>
          <div className="text-xs text-red-700 space-y-1">
            <div>Project: <strong>{explanation.project_code || project?.project_code}</strong></div>
            <div>Sanction Amount: {formatINR(explanation.sanctioned)} · Spent: {formatINR(explanation.spent)} · Remaining: {formatINR(explanation.remaining)} · Estimated Completion Cost: {formatINR(explanation.completionCost)}</div>
            <div className="font-semibold">Expected Shortfall: {formatINR(explanation.shortfall)}</div>
          </div>
          <div className="mt-3 text-sm text-slate-700">
            <div className="font-medium text-slate-800 mb-1">AI Finding:</div>
            <div>{explanation.finding}</div>
          </div>
          <div className="mt-2 text-sm text-slate-700">
            <div className="font-medium text-slate-800 mb-1">Recommended Action:</div>
            <div>{explanation.recommendedAction}</div>
          </div>
          <div className="mt-3 text-[11px] text-slate-500 italic">This is a financial risk indicator, not a fraud determination. Human authorities must make the final decision.</div>
        </div>
      )}

      {/* Completion forecast summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2"><FileSearch className="w-4 h-4 text-cyan-600" /> Project Completion Forecast</div>
        <ForecastSummary f={f} />
      </div>
    </div>
  );
}

function ForecastSummary({ f }) {
  if (f.financialStatus === "INSUFFICIENT_DATA") {
    return <div className="text-sm text-slate-500">Insufficient reliable data to estimate completion cost (progress or sanction missing).</div>;
  }
  const rows = [
    ["Work Completed", f.completionPct + "%"],
    ["Amount Spent", formatINR(f.spent)],
    ["Remaining Sanction", formatINR(f.remaining)],
    ["Estimated Completion Cost", f.completionCost != null ? formatINR(f.completionCost) : "—"],
  ];
  return (
    <div className="space-y-1">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between text-sm"><span className="text-slate-500">{k}</span><span className="font-medium text-slate-800">{v}</span></div>
      ))}
      <div className="pt-2 mt-2 border-t border-slate-100">
        {f.financialStatus === "WITHIN_SANCTION" && <div className="text-sm text-emerald-700 font-medium">✓ Expected to complete within sanction.</div>}
        {f.financialStatus === "CLOSE_TO_LIMIT" && <div className="text-sm text-amber-700 font-medium">⚠ Approaching the sanctioned financial limit.</div>}
        {f.financialStatus === "EXCEEDS_SANCTION" && <div className="text-sm text-red-700 font-medium">⚠ Expected cost exceeds remaining sanction. Shortfall: {formatINR(f.shortfall)}.</div>}
      </div>
    </div>
  );
}

function StatusItem({ label, value, tone }) {
  return (
    <div className="border border-slate-200 rounded-lg p-2.5">
      <div className="text-xs text-slate-500">{label}</div>
      <span className={`inline-block mt-1 text-xs px-2 py-0.5 rounded-full border ${tone}`}>{value}</span>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div className="border border-slate-100 rounded-lg p-2.5">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-sm font-semibold text-slate-800">{value}</div>
    </div>
  );
}

function workStarted(p) {
  return ["work_started", "in_progress", "under_review", "completed"].includes(p?.status);
}
function stageIcon(s) {
  return s === "VERIFIED" ? CheckCircle2 : s === "PENDING_VERIFICATION" ? Circle : AlertTriangle;
}
function stageTone(s) {
  return s === "VERIFIED" ? "ok" : s === "PENDING_VERIFICATION" ? "pending" : s === "ISSUE_DETECTED" ? "warn" : s === "NOT_SUITABLE" ? "crit" : "na";
}
function finIcon(s) {
  return s === "WITHIN_SANCTION" ? CheckCircle2 : s === "EXCEEDS_SANCTION" ? ShieldAlert : AlertTriangle;
}
function finTone(s) {
  return s === "WITHIN_SANCTION" ? "ok" : s === "CLOSE_TO_LIMIT" ? "warn" : s === "EXCEEDS_SANCTION" ? "crit" : "pending";
}
function toneClasses(t) {
  return {
    ok: "bg-emerald-500 text-white border-emerald-500",
    pending: "bg-white text-slate-400 border-slate-300",
    warn: "bg-amber-500 text-white border-amber-500",
    crit: "bg-red-500 text-white border-red-500",
    na: "bg-slate-200 text-slate-500 border-slate-300"
  }[t] || "bg-white text-slate-400 border-slate-300";
}
function gpsLabel(photos) {
  const verified = photos.some(p => p.gps_status === "VERIFIED");
  const critical = photos.some(p => p.gps_status === "CRITICAL");
  if (critical) return "Critical";
  if (verified) return "Verified";
  if (photos.length) return "Pending";
  return "No Data";
}
function gpsTone(photos) {
  const l = gpsLabel(photos);
  if (l === "Verified") return "bg-emerald-100 text-emerald-700 border-emerald-200";
  if (l === "Critical") return "bg-red-100 text-red-700 border-red-200";
  if (l === "Pending") return "bg-amber-100 text-amber-700 border-amber-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}