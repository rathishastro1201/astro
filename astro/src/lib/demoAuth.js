import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";

// Demo / simulation auth layer.
// Stores a mock user profile in localStorage so a judge can log in as any role
// without a registered account. Real registered users still use Base44 auth;
// when a demo session exists it takes precedence throughout the UI.

const DEMO_KEY = "guardian_demo_user";

// One demo profile per role. Jurisdictions are aligned with the seeded Tamil Nadu
// demo data so each role sees relevant projects.
export const ROLE_PROFILES = {
  MP: {
    role: "MP",
    label: "Member of Parliament (MP)",
    short: "MP",
    full_name: "Hon. S. Kavitha",
    email: "mp.krishnagiri@gov.in",
    jurisdiction: "Krishnagiri",
    jurisdictionLabel: "Constituency",
    jurisdictionValue: "Krishnagiri Parliamentary Constituency",
    state: "Tamil Nadu",
    id: "MP-DEMO"
  },
  SNA: {
    role: "SNA",
    label: "State Nodal Authority",
    short: "SNA",
    full_name: "State Nodal Officer, Tamil Nadu",
    email: "sna.tn@gov.in",
    jurisdiction: "Tamil Nadu",
    jurisdictionLabel: "State",
    jurisdictionValue: "Tamil Nadu",
    state: "Tamil Nadu",
    id: "SNA-DEMO"
  },
  DA: {
    role: "DA",
    label: "District Authority (DA)",
    short: "DA",
    full_name: "District Collector, Krishnagiri",
    email: "da.krishnagiri@gov.in",
    jurisdiction: "Krishnagiri",
    jurisdictionLabel: "District",
    jurisdictionValue: "Krishnagiri District",
    state: "Tamil Nadu",
    id: "DA-DEMO"
  },
  IA: {
    role: "IA",
    label: "Implementing Agency (IA)",
    short: "IA",
    full_name: "IA Officer R. Kumar",
    email: "ia.kumar@gov.in",
    jurisdiction: "Krishnagiri",
    jurisdictionLabel: "Agency",
    jurisdictionValue: "Regional Implementing Agency",
    state: "Tamil Nadu",
    id: "IA-DEMO"
  },
  PWD: {
    role: "PWD",
    label: "PWD / Technical Officer",
    short: "PWD",
    full_name: "Executive Engineer, PWD",
    email: "pwd.tech@gov.in",
    jurisdiction: "Tamil Nadu",
    jurisdictionLabel: "Division",
    jurisdictionValue: "PWD Technical Division",
    state: "Tamil Nadu",
    id: "PWD-DEMO"
  },
  PE: {
    role: "PE",
    label: "Project Engineer (PE)",
    short: "PE",
    full_name: "Project Engineer, Krishnagiri Division",
    email: "pe.krishnagiri@gov.in",
    jurisdiction: "Krishnagiri",
    jurisdictionLabel: "Assignment",
    jurisdictionValue: "Assigned Projects",
    state: "Tamil Nadu",
    id: "PE-DEMO"
  },
  ARO: {
    role: "ARO",
    label: "Authorized Reviewing Officer",
    short: "ARO",
    full_name: "Authorized Reviewing Officer",
    email: "aro.review@gov.in",
    jurisdiction: "Tamil Nadu",
    jurisdictionLabel: "Scope",
    jurisdictionValue: "State-wide Review",
    state: "Tamil Nadu",
    id: "ARO-DEMO"
  },
  ADMIN: {
    role: "ADMIN",
    label: "Ministry / Administrator",
    short: "ADMIN",
    full_name: "Ministry Administrator",
    email: "admin.ministry@gov.in",
    jurisdiction: "India",
    jurisdictionLabel: "Scope",
    jurisdictionValue: "National / State-wide",
    state: "All States",
    id: "ADMIN-DEMO"
  }
};

export const ROLE_KEYS = Object.keys(ROLE_PROFILES);

export function getDemoUser() {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setDemoUser(profile) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(profile));
}

export function clearDemoUser() {
  localStorage.removeItem(DEMO_KEY);
}

export function isDemoMode() {
  return !!getDemoUser();
}

// Hook used across the app: returns the demo user when in simulation mode,
// otherwise the real authenticated user.
export function useCurrentUser() {
  const [user, setUser] = useState(() => getDemoUser());
  useEffect(() => {
    const demo = getDemoUser();
    if (demo) {
      setUser(demo);
      return;
    }
    base44.auth.me().then(setUser).catch(() => setUser(null));
  }, []);
  return user;
}