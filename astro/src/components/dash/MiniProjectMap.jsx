import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { mapStatusColor, mapStatusLabel } from "@/lib/guardian";

// Compact Leaflet map showing role-scoped projects, color-coded by map status.
function coloredIcon(status) {
  const color = mapStatusColor(status);
  return L.divIcon({
    className: "",
    html: `<div style="width:16px;height:16px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4)"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8]
  });
}

export default function MiniProjectMap({ projects, height = 320 }) {
  if (!projects || projects.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-center" style={{ height }}>
        <div className="text-sm text-slate-400">No projects to display on map.</div>
      </div>
    );
  }
  const pts = projects.filter(p => p.location_lat && p.location_lng);
  if (pts.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-center" style={{ height }}>
        <div className="text-sm text-slate-400">No geo-located projects.</div>
      </div>
    );
  }
  const lats = pts.map(p => p.location_lat);
  const lngs = pts.map(p => p.location_lng);
  const center = [(Math.min(...lats) + Math.max(...lats)) / 2, (Math.min(...lngs) + Math.max(...lngs)) / 2];
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-3">
      <div className="text-sm font-semibold text-slate-700 mb-2 px-2">PROJECT MAP</div>
      <MapContainer center={center} zoom={7} style={{ height, width: "100%", borderRadius: "0.5rem" }} scrollWheelZoom={false}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
        {pts.map(p => (
          <Marker key={p.id || p.project_code} position={[p.location_lat, p.location_lng]} icon={coloredIcon(p.map_status)}>
            <Popup>
              <div className="text-xs">
                <div className="font-semibold">{p.project_code}</div>
                <div>{p.name}</div>
                <div style={{ color: mapStatusColor(p.map_status) }}>{mapStatusLabel(p.map_status)}</div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      <Legend />
    </div>
  );
}

function Legend() {
  const items = [
    ["verified", "Verified"], ["under_review", "Under Review"], ["clarification", "Clarification"],
    ["warning", "Warning"], ["escalated", "Escalated"]
  ];
  return (
    <div className="flex flex-wrap gap-3 mt-2 px-2">
      {items.map(([k, label]) => (
        <div key={k} className="flex items-center gap-1.5 text-[11px] text-slate-600">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: mapStatusColor(k) }} />
          {label}
        </div>
      ))}
    </div>
  );
}