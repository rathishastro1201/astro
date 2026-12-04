// Shared financial-feasibility + land/site assessment engine.
// Used by the AI Monitoring Dashboard and the Project Blueprint on Project Detail.
// Deterministic — no LLM, no fraud labels. Human authorities make the final call.

// Configurable threshold: if estimated completion cost is within this fraction
// of the remaining sanction, the project is "close to the limit".
export const CLOSE_TO_LIMIT_THRESHOLD = 0.1; // 10%

// ---- Core financial feasibility calculation ----
// Estimated cost to COMPLETE = historical burn rate × remaining work fraction.
// burn rate = spent / physical_progress (per %). If no progress yet, unknown.
export function computeFeasibility(project) {
  const sanctioned = num(project?.sanctioned_amount);
  const spent = num(project?.spent_amount);
  const progress = num(project?.physical_progress);
  const remaining = sanctioned - spent;

  let completionCost = null; // cost required to finish remaining work
  let estimatedTotal = null;
  let provisional = false;

  if (progress > 0 && progress < 100) {
    const burnPerPct = spent / progress; // ₹ spent per 1% of work
    completionCost = burnPerPct * (100 - progress);
    estimatedTotal = spent + completionCost;
  } else if (progress >= 100) {
    completionCost = 0;
    estimatedTotal = spent;
  } else {
    // progress == 0 → cannot reliably estimate; mark provisional
    completionCost = null;
    estimatedTotal = null;
    provisional = true;
  }

  let financialStatus = "INSUFFICIENT_DATA"; // WITHIN_SANCTION | CLOSE_TO_LIMIT | EXCEEDS_SANCTION | INSUFFICIENT_DATA
  let sanctionSuitability = "INSUFFICIENT_DATA"; // SUITABLE | BORDERLINE | NOT_SUFFICIENT | INSUFFICIENT_DATA
  let shortfall = 0;

  if (completionCost === null || !sanctioned) {
    financialStatus = "INSUFFICIENT_DATA";
    sanctionSuitability = "INSUFFICIENT_DATA";
  } else if (estimatedTotal <= sanctioned) {
    // within sanction — check how close to the limit
    const ratio = sanctioned > 0 ? estimatedTotal / sanctioned : 0;
    if (ratio >= 1 - CLOSE_TO_LIMIT_THRESHOLD) {
      financialStatus = "CLOSE_TO_LIMIT";
      sanctionSuitability = "BORDERLINE";
    } else {
      financialStatus = "WITHIN_SANCTION";
      sanctionSuitability = "SUITABLE";
    }
  } else {
    financialStatus = "EXCEEDS_SANCTION";
    sanctionSuitability = "NOT_SUFFICIENT";
    shortfall = estimatedTotal - sanctioned;
  }

  return {
    sanctioned,
    spent,
    remaining,
    completionCost,
    estimatedTotal,
    shortfall,
    completionPct: progress,
    remainingWorkPct: 100 - progress,
    financialStatus,
    sanctionSuitability,
    provisional,
    // provisional also true when land not verified (set by caller via markProvisional)
  };
}

// Mark feasibility provisional when land/site verification is incomplete.
export function withLandProvisional(feasibility, landStatus) {
  const provisionalLand = landStatus !== "VERIFIED" && landStatus !== "NOT_APPLICABLE";
  return { ...feasibility, provisional: feasibility.provisional || provisionalLand };
}

// ---- Land / site status assessment ----
// Uses actual site photos when available (Project Detail), otherwise falls back
// to the project's stored map_status (dashboard-level, no per-project photo fetch).
export function assessLandStatus(project, photos = []) {
  const hasGps = project?.location_lat && project?.location_lng;
  if (photos.length > 0) {
    if (photos.some(p => p.gps_status === "CRITICAL")) return "NOT_SUITABLE";
    if (photos.some(p => p.gps_status === "WARNING" || p.ai_image_status === "SUSPECTED_MANIPULATED" || p.duplicate_status === "DUPLICATE")) return "ISSUE_DETECTED";
    if (photos.some(p => p.gps_status === "VERIFIED")) return "VERIFIED";
    return "PENDING_VERIFICATION";
  }
  // No photos — derive from map_status / GPS presence.
  const ms = project?.map_status;
  if (ms === "verified") return "VERIFIED";
  if (ms === "clarification") return "ISSUE_DETECTED";
  if (ms === "warning" || ms === "escalated") return "NOT_SUITABLE";
  if (hasGps) return "PENDING_VERIFICATION";
  return "NOT_APPLICABLE";
}

export function landStatusLabel(s) {
  return { VERIFIED: "Verified", PENDING_VERIFICATION: "Pending Verification", ISSUE_DETECTED: "Issue Detected", NOT_SUITABLE: "Not Suitable", NOT_APPLICABLE: "Not Applicable" }[s] || s;
}

export function landStatusTone(s) {
  return {
    VERIFIED: "bg-emerald-100 text-emerald-700 border-emerald-200",
    PENDING_VERIFICATION: "bg-amber-100 text-amber-700 border-amber-200",
    ISSUE_DETECTED: "bg-orange-100 text-orange-700 border-orange-200",
    NOT_SUITABLE: "bg-red-100 text-red-700 border-red-200",
    NOT_APPLICABLE: "bg-slate-100 text-slate-600 border-slate-200"
  }[s] || "bg-slate-100 text-slate-600 border-slate-200";
}

export function financialStatusLabel(s) {
  return { WITHIN_SANCTION: "Within Sanction", CLOSE_TO_LIMIT: "Near Sanction Limit", EXCEEDS_SANCTION: "Exceeds Sanction", INSUFFICIENT_DATA: "Insufficient Data" }[s] || s;
}

export function financialStatusTone(s) {
  return {
    WITHIN_SANCTION: "bg-emerald-100 text-emerald-700 border-emerald-200",
    CLOSE_TO_LIMIT: "bg-amber-100 text-amber-700 border-amber-200",
    EXCEEDS_SANCTION: "bg-red-100 text-red-700 border-red-200",
    INSUFFICIENT_DATA: "bg-slate-100 text-slate-600 border-slate-200"
  }[s] || "bg-slate-100 text-slate-600 border-slate-200";
}

export function suitabilityLabel(s) {
  return { SUITABLE: "Suitable", BORDERLINE: "Borderline", NOT_SUFFICIENT: "Not Sufficient", INSUFFICIENT_DATA: "Insufficient Data" }[s] || s;
}

// Deterministic AI-style explanation for projects projected to exceed sanction.
// Neutral wording — never labels fraud.
export function buildExceedsExplanation(project, f) {
  return {
    project_code: project?.project_code,
    sanctioned: f.sanctioned,
    spent: f.spent,
    remaining: f.remaining,
    completionCost: f.completionCost,
    shortfall: f.shortfall,
    finding: `The current expenditure (₹${fmt(f.spent)}) and remaining work (${f.remainingWorkPct}%) indicate the project may exceed the available sanctioned amount (₹${fmt(f.sanctioned)}). Projected total cost (₹${fmt(f.estimatedTotal)}) is higher than the sanction by ₹${fmt(f.shortfall)}.`,
    recommendedAction: "Review remaining work quantities, recent bills, material usage and project estimates. Confirm whether a revised sanction or scope revision is required.",
    label: "Budget Overrun Risk"
  };
}

function num(v) { const n = Number(v); return isFinite(n) ? n : 0; }
function fmt(n) { return Math.round(n).toLocaleString("en-IN"); }