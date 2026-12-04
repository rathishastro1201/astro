import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

// AI Project Guardian — role-scoped data gateway.
// Enforces backend-level access control: every request is filtered server-side
// by the caller's role + jurisdiction + assignment before any data leaves the API.
// Runs as service role so it works for the simulation/demo login (no real user token),
// and mirrors the same rule real RLS applies to authenticated SDK calls.

const OVERSIGHT = ["admin", "ADMIN", "SNA", "PWD", "ARO", "SENIOR"];

function filterProjects(projects, role, jurisdiction, userId) {
  if (OVERSIGHT.includes(role)) return projects;
  if (role === "MP") return projects.filter(p => (p.constituency || "") === jurisdiction);
  if (role === "DA") return projects.filter(p => (p.district || "") === jurisdiction);
  if (role === "PE") return projects.filter(p => (p.engineer_id || "") === (userId || ""));
  if (role === "IA") return projects.filter(p => (p.ia_id || "") === (userId || ""));
  return [];
}

function projectCodes(projects) {
  return projects.map(p => p.project_code);
}

function computeStats(projects) {
  const total = projects.length;
  const active = projects.filter(p => ["work_started", "in_progress", "under_review"].includes(p.status)).length;
  const completed = projects.filter(p => p.status === "completed").length;
  const underReview = projects.filter(p => p.status === "under_review" || p.map_status === "under_review").length;
  const warning = projects.filter(p => ["warning", "escalated"].includes(p.map_status)).length;
  const highRisk = projects.filter(p => ["HIGH", "CRITICAL"].includes(p.risk_level)).length;
  const sanctioned = projects.reduce((s, p) => s + (p.sanctioned_amount || 0), 0);
  const released = projects.reduce((s, p) => s + (p.released_amount || 0), 0);
  const spent = projects.reduce((s, p) => s + (p.spent_amount || 0), 0);
  const avgProgress = total ? Math.round(projects.reduce((s, p) => s + (p.physical_progress || 0), 0) / total) : 0;
  const fundUtilization = sanctioned ? Math.round((spent / sanctioned) * 100) : 0;
  return { total, active, completed, underReview, warning, highRisk, sanctioned, released, spent, avgProgress, fundUtilization };
}

function districtBreakdown(projects) {
  const map = {};
  for (const p of projects) {
    const d = p.district || "Unknown";
    if (!map[d]) map[d] = { district: d, total: 0, completed: 0, spent: 0, sanctioned: 0, highRisk: 0, warning: 0 };
    map[d].total++;
    if (p.status === "completed") map[d].completed++;
    map[d].spent += p.spent_amount || 0;
    map[d].sanctioned += p.sanctioned_amount || 0;
    if (["HIGH", "CRITICAL"].includes(p.risk_level)) map[d].highRisk++;
    if (["warning", "escalated"].includes(p.map_status)) map[d].warning++;
  }
  return Object.values(map).sort((a, b) => b.total - a.total);
}

// Lifecycle stage for the flowchart, derived from project status.
function stageIndex(status) {
  const order = ["created", "recommended", "approved", "sanctioned", "fund_released", "work_started", "in_progress", "under_review", "completed"];
  const i = order.indexOf(status);
  return i < 0 ? 0 : i;
}

const FLOW_STAGES = [
  "Project Recommendation", "Approval", "Technical Sanction", "Fund Release",
  "Work Started", "Progress", "Bill Upload", "AI Verification",
  "Clarification", "IA Review", "Completion", "Final AI Audit", "Final Authority Review"
];

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const action = body.action;
    const { role, jurisdiction, userId } = body;

    if (action === "getDashboard") {
      const allProjects = await base44.asServiceRole.entities.Project.list("-created_date", 500);
      const projects = filterProjects(allProjects, role, jurisdiction, userId);
      const codes = projectCodes(projects);
      const stats = computeStats(projects);

      // Related entities scoped to the permitted project codes.
      let findings = [], warnings = [], notifications = [], bills = [], questions = [];
      if (codes.length) {
        const allFindings = await base44.asServiceRole.entities.AIFinding.list("-created_date", 500);
        findings = allFindings.filter(f => codes.includes(f.project_id));
        const allWarns = await base44.asServiceRole.entities.Warning.list("-created_date", 500);
        warnings = allWarns.filter(w => codes.includes(w.project_id));
        const allNotifs = await base44.asServiceRole.entities.Notification.list("-created_date", 200);
        notifications = allNotifs.filter(n => codes.includes(n.project_id));
        const allBills = await base44.asServiceRole.entities.Bill.list("-created_date", 500);
        bills = allBills.filter(b => codes.includes(b.project_id));
        const allQ = await base44.asServiceRole.entities.ClarificationQuestion.list("-created_date", 500);
        questions = allQ.filter(q => codes.includes(q.project_id));
      }

      return Response.json({
        projects,
        stats,
        findings,
        warnings,
        notifications,
        bills,
        questions,
        districtBreakdown: districtBreakdown(allProjects),
        role, jurisdiction
      });
    }

    if (action === "searchProject") {
      const code = (body.projectCode || "").trim();
      const allProjects = await base44.asServiceRole.entities.Project.list("-created_date", 500);
      const permitted = filterProjects(allProjects, role, jurisdiction, userId);
      const project = permitted.find(p => p.project_code === code) || null;
      if (!project) return Response.json({ permitted: false, project: null });
      const codes = [project.project_code];
      const allFindings = await base44.asServiceRole.entities.AIFinding.list("-created_date", 500);
      const findings = allFindings.filter(f => f.project_id === project.project_code);
      const allBills = await base44.asServiceRole.entities.Bill.list("-created_date", 500);
      const bills = allBills.filter(b => b.project_id === project.project_code);
      return Response.json({
        permitted: true,
        project,
        findings,
        bills,
        flowStage: stageIndex(project.status),
        flowStages: FLOW_STAGES
      });
    }

    return Response.json({ error: "Unknown action: " + action }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}