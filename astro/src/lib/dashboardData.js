import { base44 } from "@/api/base44Client";
import { getDemoUser } from "@/lib/demoAuth";
import { getLocalDashboard } from "@/lib/localData";

// Frontend helper that calls the role-scoped backend data gateway.
// All filtering happens server-side in the guardianData function (backend-level
// access control); the client only receives data the role is permitted to see.

export async function fetchDashboard(user) {
  if (!user) return emptyDashboard();
  if (getDemoUser()) return getLocalDashboard(user);
  const res = await base44.functions.invoke("guardianData", {
    action: "getDashboard",
    role: user.role,
    jurisdiction: user.jurisdiction,
    userId: user.id
  });
  return res.data;
}

export async function searchProject(user, projectCode) {
  if (!user || !projectCode) return null;
  const res = await base44.functions.invoke("guardianData", {
    action: "searchProject",
    role: user.role,
    jurisdiction: user.jurisdiction,
    userId: user.id,
    projectCode
  });
  return res.data;
}

function emptyDashboard() {
  return {
    projects: [], stats: {}, findings: [], warnings: [],
    notifications: [], bills: [], questions: [], districtBreakdown: []
  };
}