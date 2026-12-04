import { filterProjectsForUser } from "@/lib/guardian";

const DEMO_PROJECTS = [
  {
    id: "demo-project-1",
    project_code: "TN-KGI-2025-001",
    name: "Krishnagiri Rural Road Improvement",
    constituency: "Krishnagiri",
    district: "Krishnagiri",
    engineer_id: "PE-DEMO",
    ia_id: "IA-DEMO",
    status: "in_progress",
    map_status: "under_review",
    risk_level: "MEDIUM",
    risk_score: 46,
    sanctioned_amount: 8500000,
    released_amount: 5100000,
    spent_amount: 3200000,
    physical_progress: 58,
    location_lat: 12.5186,
    location_lng: 78.2137,
    created_date: "2025-02-10T00:00:00.000Z"
  },
  {
    id: "demo-project-2",
    project_code: "TN-KGI-2025-002",
    name: "Government Primary Health Centre Upgrade",
    constituency: "Krishnagiri",
    district: "Krishnagiri",
    engineer_id: "PE-DEMO",
    ia_id: "IA-DEMO",
    status: "under_review",
    map_status: "warning",
    risk_level: "HIGH",
    risk_score: 78,
    sanctioned_amount: 12500000,
    released_amount: 7500000,
    spent_amount: 8300000,
    physical_progress: 42,
    location_lat: 12.5266,
    location_lng: 78.2141,
    created_date: "2025-03-18T00:00:00.000Z"
  },
  {
    id: "demo-project-3",
    project_code: "TN-SLM-2025-003",
    name: "Salem Drinking Water Network",
    constituency: "Salem",
    district: "Salem",
    engineer_id: "PE-OTHER",
    ia_id: "IA-OTHER",
    status: "completed",
    map_status: "verified",
    risk_level: "LOW",
    risk_score: 12,
    sanctioned_amount: 6200000,
    released_amount: 6200000,
    spent_amount: 5900000,
    physical_progress: 100,
    location_lat: 11.6643,
    location_lng: 78.146,
    created_date: "2024-11-06T00:00:00.000Z"
  }
];

const LOCAL_BILLS_KEY = "guardian_demo_bills";
const LOCAL_PHOTOS_KEY = "guardian_demo_photos";
const LOCAL_QUESTIONS_KEY = "guardian_demo_questions";
const LOCAL_REVIEWS_KEY = "guardian_demo_reviews";
const LOCAL_AUDIT_KEY = "guardian_demo_audit";
const LOCAL_RESPONSES_KEY = "guardian_demo_responses";
const LOCAL_FINDINGS_KEY = "guardian_demo_findings";

function readLocalList(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
}

function writeLocalList(key, values) {
  localStorage.setItem(key, JSON.stringify(values));
}

function computeStats(projects) {
  const sanctioned = projects.reduce((sum, project) => sum + project.sanctioned_amount, 0);
  return {
    total: projects.length,
    active: projects.filter(project => ["work_started", "in_progress", "under_review"].includes(project.status)).length,
    completed: projects.filter(project => project.status === "completed").length,
    underReview: projects.filter(project => project.status === "under_review" || project.map_status === "under_review").length,
    warning: projects.filter(project => ["warning", "escalated"].includes(project.map_status)).length,
    highRisk: projects.filter(project => ["HIGH", "CRITICAL"].includes(project.risk_level)).length,
    sanctioned,
    released: projects.reduce((sum, project) => sum + project.released_amount, 0),
    spent: projects.reduce((sum, project) => sum + project.spent_amount, 0),
    avgProgress: projects.length ? Math.round(projects.reduce((sum, project) => sum + project.physical_progress, 0) / projects.length) : 0,
    fundUtilization: sanctioned ? Math.round(projects.reduce((sum, project) => sum + project.spent_amount, 0) / sanctioned * 100) : 0
  };
}

function computeDistrictBreakdown(projects) {
  const districts = {};
  projects.forEach(project => {
    const district = project.district || "Unknown";
    if (!districts[district]) districts[district] = { district, total: 0, completed: 0, spent: 0, sanctioned: 0, highRisk: 0, warning: 0 };
    districts[district].total += 1;
    districts[district].completed += project.status === "completed" ? 1 : 0;
    districts[district].spent += project.spent_amount || 0;
    districts[district].sanctioned += project.sanctioned_amount || 0;
    districts[district].highRisk += ["HIGH", "CRITICAL"].includes(project.risk_level) ? 1 : 0;
    districts[district].warning += ["warning", "escalated"].includes(project.map_status) ? 1 : 0;
  });
  return Object.values(districts).sort((a, b) => b.total - a.total);
}

export function getLocalDashboard(user) {
  const projects = filterProjectsForUser(DEMO_PROJECTS, user);
  const projectCodes = new Set(projects.map(project => project.project_code));
  const bills = readLocalList(LOCAL_BILLS_KEY).filter(bill => projectCodes.has(bill.project_id));
  const questions = readLocalList(LOCAL_QUESTIONS_KEY).filter(question => projectCodes.has(question.project_id));
  const findings = bills.filter(bill => bill.amount_mismatch || bill.duplicate_bill).map(bill => ({
    id: `finding-${bill.id}`,
    project_id: bill.project_id,
    category: bill.duplicate_bill ? "duplicate" : "financial",
    severity: bill.mismatch_severity || "HIGH",
    reason: bill.mismatch_reason,
    evidence: `Bill ${bill.bill_number}: ${bill.mismatch_reason}`,
    recommended_action: "Review the bill amount and provide approval or correction details.",
    status: "new",
    created_date: bill.uploaded_at || new Date().toISOString()
  }));
  return {
    projects,
    stats: computeStats(projects),
    findings,
    warnings: [],
    notifications: [],
    bills,
    questions,
    districtBreakdown: computeDistrictBreakdown(projects),
    role: user.role,
    jurisdiction: user.jurisdiction
  };
}

export function getLocalProjects() {
  return [...DEMO_PROJECTS];
}

export function getLocalProject(projectCode) {
  return getLocalProjects().find(project => project.project_code === projectCode) || null;
}

function seedLocalDemoBillsForProject(projectCode) {
  const existing = readLocalList(LOCAL_BILLS_KEY).filter(bill => bill.project_id === projectCode);
  if (existing.length > 0) return existing;

  const seedByProject = {
    "TN-KGI-2025-001": [
      {
        id: "demo-bill-001",
        project_id: "TN-KGI-2025-001",
        bill_number: "TN-KGI-2025-001-B1",
        invoice_number: "INV-2025-001",
        vendor: "Krishnagiri Civil Works Pvt Ltd",
        total_amount: 240000,
        subtotal: 220000,
        tax: 20000,
        file_name: "bill-001.pdf",
        validation_status: "valid",
        anomaly_status: "VALID",
        ocr_status: "demo",
        is_valid_document: true,
        uploaded_at: "2025-04-18T09:00:00.000Z",
        items: [{ name: "Cement", quantity: 140, unit: "bags" }, { name: "Steel", quantity: 220, unit: "kg" }],
      },
      {
        id: "demo-bill-002",
        project_id: "TN-KGI-2025-001",
        bill_number: "TN-KGI-2025-001-B2",
        invoice_number: "INV-2025-002",
        vendor: "Sathya Road Materials",
        total_amount: 310000,
        subtotal: 285000,
        tax: 25000,
        file_name: "bill-002.pdf",
        validation_status: "valid",
        anomaly_status: "VALID",
        ocr_status: "demo",
        is_valid_document: true,
        uploaded_at: "2025-04-25T11:30:00.000Z",
        items: [{ name: "Cement", quantity: 180, unit: "bags" }, { name: "Sand", quantity: 26, unit: "tonne" }],
      },
      {
        id: "demo-bill-003",
        project_id: "TN-KGI-2025-001",
        bill_number: "TN-KGI-2025-001-B3",
        invoice_number: "INV-2025-003",
        vendor: "Rajendra Electricals",
        total_amount: 185000,
        subtotal: 170000,
        tax: 15000,
        file_name: "bill-003.pdf",
        validation_status: "valid",
        anomaly_status: "VALID",
        ocr_status: "demo",
        is_valid_document: true,
        uploaded_at: "2025-05-02T14:15:00.000Z",
        items: [{ name: "Electrical", quantity: 42, unit: "fixtures" }, { name: "Pipes", quantity: 16, unit: "units" }],
      },
      {
        id: "demo-bill-004",
        project_id: "TN-KGI-2025-001",
        bill_number: "TN-KGI-2025-001-B4",
        invoice_number: "INV-2025-004",
        vendor: "Rural Infra Traders",
        total_amount: 265000,
        subtotal: 240000,
        tax: 25000,
        file_name: "bill-004.pdf",
        validation_status: "valid",
        anomaly_status: "VALID",
        ocr_status: "demo",
        is_valid_document: true,
        uploaded_at: "2025-05-10T08:45:00.000Z",
        items: [{ name: "Steel", quantity: 280, unit: "kg" }, { name: "Bricks", quantity: 540, unit: "nos" }],
      }
    ]
  };

  const demoBills = seedByProject[projectCode] || [];
  if (!demoBills.length) return existing;

  const allBills = [...demoBills, ...readLocalList(LOCAL_BILLS_KEY).filter(bill => bill.project_id !== projectCode)];
  writeLocalList(LOCAL_BILLS_KEY, allBills);
  return demoBills;
}

export function getLocalBills(projectCode) {
  if (!projectCode) return [];
  return seedLocalDemoBillsForProject(projectCode);
}

export function saveLocalBill(bill) {
  const bills = readLocalList(LOCAL_BILLS_KEY);
  const saved = { ...bill, id: bill.id || `demo-bill-${Date.now()}` };
  writeLocalList(LOCAL_BILLS_KEY, [saved, ...bills]);
  return saved;
}

export function getLocalPhotos(projectCode) {
  return readLocalList(LOCAL_PHOTOS_KEY).filter(photo => photo.project_id === projectCode);
}

export function saveLocalPhoto(photo) {
  const photos = readLocalList(LOCAL_PHOTOS_KEY);
  const saved = { ...photo, id: photo.id || `demo-photo-${Date.now()}` };
  writeLocalList(LOCAL_PHOTOS_KEY, [saved, ...photos]);
  return saved;
}

export function getLocalQuestions(projectCodes) {
  const codes = new Set(projectCodes || []);
  return readLocalList(LOCAL_QUESTIONS_KEY).filter(question => codes.has(question.project_id));
}

export function saveLocalQuestion(question) {
  const questions = readLocalList(LOCAL_QUESTIONS_KEY);
  const saved = { ...question, id: question.id || `demo-question-${Date.now()}` };
  writeLocalList(LOCAL_QUESTIONS_KEY, [saved, ...questions]);
  return saved;
}

export function getLocalResponses(projectCode) {
  return readLocalList(LOCAL_RESPONSES_KEY).filter(response => response.project_id === projectCode);
}

export function saveLocalResponse(response) {
  const responses = readLocalList(LOCAL_RESPONSES_KEY);
  const saved = { ...response, id: response.id || `demo-response-${Date.now()}`, created_date: response.created_date || new Date().toISOString() };
  writeLocalList(LOCAL_RESPONSES_KEY, [saved, ...responses]);
  return saved;
}

export function getLocalReviews(projectCode) {
  return readLocalList(LOCAL_REVIEWS_KEY).filter(review => review.project_id === projectCode);
}

export function getLocalFindings(projectCode) {
  return readLocalList(LOCAL_FINDINGS_KEY).filter(finding => finding.project_id === projectCode);
}

export function saveLocalFinding(finding) {
  const findings = readLocalList(LOCAL_FINDINGS_KEY);
  const saved = { ...finding, id: finding.id || `demo-finding-${Date.now()}`, created_date: finding.created_date || new Date().toISOString() };
  writeLocalList(LOCAL_FINDINGS_KEY, [saved, ...findings.filter(item => item.id !== saved.id)]);
  return saved;
}

export function saveLocalReview(review) {
  const reviews = readLocalList(LOCAL_REVIEWS_KEY);
  const saved = { ...review, id: review.id || `demo-review-${Date.now()}`, created_date: review.created_date || new Date().toISOString() };
  writeLocalList(LOCAL_REVIEWS_KEY, [saved, ...reviews]);
  return saved;
}

export function getLocalAuditLogs() {
  return readLocalList(LOCAL_AUDIT_KEY);
}

export function saveLocalAuditLog(log) {
  const logs = readLocalList(LOCAL_AUDIT_KEY);
  const saved = { ...log, id: log.id || `demo-audit-${Date.now()}`, created_date: log.created_date || new Date().toISOString() };
  writeLocalList(LOCAL_AUDIT_KEY, [saved, ...logs]);
  return saved;
}