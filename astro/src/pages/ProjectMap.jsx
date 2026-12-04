import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup, CircleMarker } from "react-leaflet";
import { base44 } from "@/api/base44Client";
import { mapStatusColor, mapStatusLabel, formatINR, filterProjectsForUser } from "@/lib/guardian";
import { getDemoUser } from "@/lib/demoAuth";
import { getLocalProjects } from "@/lib/localData";
import { RiskBadge } from "@/components/Badges";
import "leaflet/dist/leaflet.css";

const TAMIL_NADU_CENTER = [11.0168, 76.9558];

export default function ProjectMap() {
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (getDemoUser()) {
        const u = getDemoUser();
        setUser(u);
        setProjects(filterProjectsForUser(getLocalProjects(), u));
        setLoading(false);
        return;
      }
      const u = await base44.auth.me();
      setUser(u);
      const all = await base44.entities.Project.list("-created_date", 200);
      setProjects(filterProjectsForUser(all, u));
      setLoading(false);
    })();
  }, []);

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-slate-200 border-t-cyan-600 rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Project Map</h1>
        <p className="text-sm text-slate-500 mt-1">GIS view of {projects.length} projects across Tamil Nadu</p>
      </div>

      <div className="flex flex-wrap gap-3 text-xs">
        {[["verified", "Verified"], ["under_review", "Under Review"], ["clarification", "Clarification"], ["warning", "Warning"], ["escalated", "Escalated"]].map(([k, label]) => (
          <div key={k} className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-full px-3 py-1">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: mapStatusColor(k) }} /> {label}
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden h-[600px]">
        <MapContainer center={TAMIL_NADU_CENTER} zoom={7} style={{ height: "100%", width: "100%" }}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
          {projects.map(p => (
            <CircleMarker key={p.id} center={[p.location_lat, p.location_lng]} radius={10} pathOptions={{ color: mapStatusColor(p.map_status), fillColor: mapStatusColor(p.map_status), fillOpacity: 0.7 }}>
              <Popup>
                <div style={{ minWidth: 200 }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{p.name}</div>
                  <div style={{ fontSize: 11, color: "#64748b", fontFamily: "monospace" }}>{p.project_code}</div>
                  <div style={{ fontSize: 11, marginTop: 4 }}>{p.district} · {p.constituency}</div>
                  <div style={{ fontSize: 11, marginTop: 4 }}>Progress: {p.physical_progress}% · {formatINR(p.spent_amount)}</div>
                  <div style={{ fontSize: 11 }}>Risk: {p.risk_level} ({p.risk_score}/100)</div>
                  <div style={{ fontSize: 11 }}>Stage: {p.current_stage || p.status}</div>
                  <a href={"/projects/" + p.project_code} style={{ color: "#0891b2", fontSize: 11 }}>View project →</a>
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {projects.slice(0, 9).map(p => (
          <Link key={p.id} to={"/projects/" + p.project_code} className="bg-white border border-slate-200 rounded-lg p-3 hover:shadow-md transition-shadow">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: mapStatusColor(p.map_status) }} />
              <span className="text-sm font-medium text-slate-800 truncate">{p.name}</span>
            </div>
            <div className="text-xs text-slate-500">{p.project_code} · {p.district}</div>
            <div className="flex items-center justify-between mt-2">
              <span className="text-xs text-slate-500">{p.physical_progress}% · {formatINR(p.spent_amount)}</span>
              <RiskBadge level={p.risk_level} />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}