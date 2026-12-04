import { base44 } from "@/api/base44Client";

// ---- Currency formatting ----
export function formatINR(amount) {
  if (amount === undefined || amount === null) return "₹0";
  const n = Number(amount);
  if (n >= 10000000) return "₹" + (n / 10000000).toFixed(2) + " Cr";
  if (n >= 100000) return "₹" + (n / 100000).toFixed(2) + " L";
  if (n >= 1000) return "₹" + (n / 1000).toFixed(1) + "K";
  return "₹" + n.toLocaleString("en-IN");
}

export function financialUtilization(spent, sanctioned) {
  if (!sanctioned) return 0;
  return (spent / sanctioned) * 100;
}

// ---- Role-based access ----
export const ROLES = ["MP", "SNA", "DA", "IA", "PWD", "PE", "ARO", "ADMIN", "PM", "SENIOR", "admin"];

// Oversight roles see all projects within their state/national scope.
const OVERSIGHT_ROLES = ["admin", "ADMIN", "SNA", "PWD", "ARO", "SENIOR"];

export function canAccessRole(userRole, required) {
  if (OVERSIGHT_ROLES.includes(userRole)) return true;
  return userRole === required;
}

// Filter projects by the logged-in user's jurisdiction/role.
// Mirrors the server-side rule in the guardianData backend function.
export function filterProjectsForUser(projects, user) {
  if (!user) return [];
  if (OVERSIGHT_ROLES.includes(user.role)) return projects;
  if (user.role === "MP") return projects.filter(p => p.constituency === user.jurisdiction);
  if (user.role === "DA") return projects.filter(p => p.district === user.jurisdiction);
  if (user.role === "PE") return projects.filter(p => p.engineer_id === user.id);
  if (user.role === "IA") return projects.filter(p => p.ia_id === user.id);
  if (user.role === "PM") return projects.filter(p => p.manager_id === user.id);
  return [];
}

// ---- Lifecycle stages ----
export const LIFECYCLE_STAGES = [
  "Project Created", "MP Recommendation", "Administrative Approval", "Technical Sanction",
  "Fund Release", "Work Started", "Progress Update", "Bill Upload", "AI Verification",
  "AI Finding", "AI Question", "Project Manager Response", "AI Re-evaluation",
  "IA Review", "Warning / Clarification", "Warning Resolution", "Final Completion",
  "Final AI Audit", "Senior Review", "Final Report"
];

export const STAGE_SHORT = [
  "Recommendation", "Approval", "Sanction", "Fund Release", "Work Started",
  "Progress", "Bill Upload", "AI Verification", "IA Review", "Completion"
];

// ---- Status colors ----
export function riskColor(level) {
  switch (level) {
    case "LOW": return "bg-emerald-100 text-emerald-700 border-emerald-200";
    case "MEDIUM": return "bg-amber-100 text-amber-700 border-amber-200";
    case "HIGH": return "bg-orange-100 text-orange-700 border-orange-200";
    case "CRITICAL": return "bg-red-100 text-red-700 border-red-200";
    default: return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

export function mapStatusColor(status) {
  switch (status) {
    case "verified": return "#16a34a";
    case "under_review": return "#eab308";
    case "clarification": return "#f97316";
    case "warning": return "#dc2626";
    case "escalated": return "#000000";
    default: return "#64748b";
  }
}

export function mapStatusLabel(status) {
  return { verified: "Verified", under_review: "Under Review", clarification: "Clarification Required", warning: "Warning", escalated: "Escalated" }[status] || status;
}

export function statusLabel(status) {
  const map = {
    created: "Created", recommended: "Recommended", approved: "Approved", sanctioned: "Sanctioned",
    fund_released: "Fund Released", work_started: "Work Started", in_progress: "In Progress",
    under_review: "Under Review", completed: "Completed"
  };
  return map[status] || status;
}

// ---- Audit logging helper (client-side, via service role through backend not needed) ----
export async function logAudit(action, entityType, entityId, details = "") {
  try {
    const demoUser = typeof localStorage !== "undefined" ? JSON.parse(localStorage.getItem("guardian_demo_user") || "null") : null;
    if (demoUser) {
      const key = "guardian_demo_audit";
      const logs = JSON.parse(localStorage.getItem(key) || "[]");
      logs.unshift({ id: `demo-audit-${Date.now()}`, action, entity_type: entityType, entity_id: entityId, user_name: demoUser.full_name || demoUser.email || "demo user", user_role: demoUser.role || "demo", details, created_date: new Date().toISOString() });
      localStorage.setItem(key, JSON.stringify(logs));
      return;
    }
  } catch (e) {}
  try {
    const user = await base44.auth.me();
    await base44.entities.AuditLog.create({
      action,
      entity_type: entityType,
      entity_id: entityId,
      user_name: user?.full_name || user?.email || "system",
      user_role: user?.role || "system",
      details
    });
  } catch (e) {
    // silent — audit log must not break flows
  }
}

export async function notify(type, projectId, title, message, severity = "info") {
  try {
    await base44.entities.Notification.create({ type, project_id: projectId, title, message, severity, status: "new" });
  } catch (e) {}
}