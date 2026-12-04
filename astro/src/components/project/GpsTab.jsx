import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { MapPin, CheckCircle2, AlertTriangle, ShieldAlert } from "lucide-react";
import { Image } from "@/components/ui/image";

// GPS verification history for a project — each live site photo's captured GPS
// vs the official project GPS (Haversine distance) and the resulting status.
export default function GpsTab({ project }) {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try { setPhotos(await base44.entities.SitePhoto.filter({ project_id: project.project_code })); }
      catch { setPhotos([]); }
      setLoading(false);
    })();
  }, [project.project_code]);

  if (loading) return <div className="text-sm text-slate-400">Loading GPS evidence…</div>;

  const tone = { VERIFIED: "emerald", WARNING: "amber", CRITICAL: "red", NO_GPS: "slate", NO_PROJECT_GPS: "amber" };

  return (
    <div className="space-y-4">
      <div className="bg-slate-50 rounded-lg p-4 text-sm">
        <div className="font-semibold text-slate-700 mb-2 flex items-center gap-2"><MapPin className="w-4 h-4 text-cyan-600" /> Official Project Location</div>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div><span className="text-slate-500">Latitude:</span> <span className="font-mono text-slate-800">{project.location_lat || "—"}</span></div>
          <div><span className="text-slate-500">Longitude:</span> <span className="font-mono text-slate-800">{project.location_lng || "—"}</span></div>
        </div>
      </div>

      <div className="text-sm font-semibold text-slate-700">GPS Verification History ({photos.length})</div>
      {photos.length === 0 ? (
        <div className="text-sm text-slate-400 text-center py-6">No site evidence captured yet.</div>
      ) : (
        <div className="space-y-2">
          {photos.map(p => {
            const c = tone[p.gps_status] || "slate";
            return (
              <div key={p.id} className="border border-slate-200 rounded-lg p-3 flex items-start gap-3">
                <Image src={p.file_url} className="w-20 h-20 rounded flex-shrink-0" fittingType="fill" />
                <div className="flex-1 min-w-0 text-sm">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-xs px-2 py-0.5 rounded-full bg-${c}-100 text-${c}-700 font-medium`}>{p.gps_status || "NO_GPS"}</span>
                    {p.distance_meters != null && <span className="text-xs text-slate-500">Distance: <strong>{p.distance_meters} m</strong></span>}
                    <span className="text-xs text-slate-400">{p.captured_at ? new Date(p.captured_at).toLocaleString() : ""}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 mt-1 text-xs text-slate-600">
                    <div>Captured: <span className="font-mono">{p.latitude?.toFixed(6)}, {p.longitude?.toFixed(6)}</span></div>
                    <div>Project: <span className="font-mono">{p.project_latitude?.toFixed(6) || "—"}, {p.project_longitude?.toFixed(6) || "—"}</span></div>
                    <div>GPS accuracy: <span className="font-mono">{p.gps_accuracy?.toFixed(0) || "—"} m</span></div>
                    <div>Image: <span className="font-mono">{p.image_quality_status || "—"}</span></div>
                  </div>
                  {p.ai_image_status === "SUSPECTED_MANIPULATED" && <div className="text-xs text-red-600 mt-1 flex items-center gap-1"><ShieldAlert className="w-3.5 h-3.5" /> Suspected manipulated image</div>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}