import { useState, useEffect } from "react";
import { fetchDashboard } from "@/lib/dashboardData";

// Loads role-scoped dashboard data from the backend gateway.
export function useDashboard(user) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    if (!user) return;
    setLoading(true);
    fetchDashboard(user)
      .then(d => { if (active) { setData(d); setLoading(false); } })
      .catch(e => { if (active) { setError(e); setLoading(false); } });
    return () => { active = false; };
  }, [user?.role, user?.jurisdiction, user?.id]);

  return { data, loading, error };
}