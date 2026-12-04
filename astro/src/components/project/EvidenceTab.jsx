import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { Camera, MapPin, AlertTriangle } from "lucide-react";
import { getDemoUser } from "@/lib/demoAuth";
import { getLocalPhotos } from "@/lib/localData";
import LiveCameraCapture from "./LiveCameraCapture";

// Site Evidence tab — live camera capture + GPS verification only (no gallery
// upload for site verification). Shows the before/current comparison and the
// GPS verification history for each captured photo.
export default function EvidenceTab({ project, user, onReload }) {
  const [photos, setPhotos] = useState([]);

  async function load() {
    if (getDemoUser()) {
      setPhotos(getLocalPhotos(project.project_code));
      return;
    }
    try { setPhotos(await base44.entities.SitePhoto.filter({ project_id: project.project_code })); }
    catch { setPhotos([]); }
  }
  useEffect(() => { load(); }, [project.project_code]);

  const canEdit = getDemoUser() || ["PE", "PWD", "admin"].includes(user?.role);
  const sorted = [...photos].sort((a, b) => new Date(a.captured_at) - new Date(b.captured_at));

  return (
    <div className="space-y-5">
      {canEdit ? (
        <LiveCameraCapture project={project} user={user} onSaved={() => load()} />
      ) : (
        <div className="text-sm text-slate-500 bg-slate-50 rounded-lg p-4">Site evidence is captured on-site by the Project Engineer / PWD officer using the device camera with GPS.</div>
      )}

      {sorted.length >= 2 && (
        <div>
          <div className="text-sm font-semibold text-slate-700 mb-2">Before / Current Comparison</div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-xs text-slate-500 mb-1">{new Date(sorted[0].captured_at).toLocaleDateString()} · {sorted[0].ai_visual_progress || "?"}%</div>
              <Image src={sorted[0].file_url} className="w-full h-40 rounded-lg" fittingType="fill" />
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-1">{new Date(sorted[sorted.length - 1].captured_at).toLocaleDateString()} · {sorted[sorted.length - 1].ai_visual_progress || "?"}%</div>
              <Image src={sorted[sorted.length - 1].file_url} className="w-full h-40 rounded-lg" fittingType="fill" />
            </div>
          </div>
          {sorted[sorted.length - 1].ai_visual_progress !== undefined && (
            <div className="mt-2 text-sm text-slate-600">
              Engineer reported: <strong>{project.physical_progress}%</strong> · AI estimated: <strong>{sorted[sorted.length - 1].ai_visual_progress}%</strong> ·
              Difference: <strong className={Math.abs(project.physical_progress - sorted[sorted.length - 1].ai_visual_progress) > 10 ? "text-orange-600" : "text-emerald-600"}>{Math.abs(project.physical_progress - sorted[sorted.length - 1].ai_visual_progress)}%</strong>
            </div>
          )}
        </div>
      )}

      <div>
        <div className="text-sm font-semibold text-slate-700 mb-3">Site Evidence ({photos.length})</div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {sorted.map(p => (
            <div key={p.id} className="border border-slate-200 rounded-lg overflow-hidden">
              <Image src={p.file_url} className="w-full h-28" fittingType="fill" />
              <div className="p-2 space-y-0.5">
                <div className="text-xs text-slate-500">{p.captured_at ? new Date(p.captured_at).toLocaleString() : ""}</div>
                <div className="flex items-center gap-1 flex-wrap">
                  {p.gps_status && <span className={`text-[10px] px-1.5 py-0.5 rounded ${p.gps_status === "VERIFIED" ? "bg-emerald-100 text-emerald-700" : p.gps_status === "WARNING" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"}`}>{p.gps_status}</span>}
                  {p.image_quality_status && p.image_quality_status !== "VERIFIED" && <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-100 text-red-700">{p.image_quality_status}</span>}
                </div>
                {p.distance_meters != null && <div className="text-[10px] text-slate-500 flex items-center gap-1"><MapPin className="w-2.5 h-2.5" />{p.distance_meters} m from site</div>}
                {p.ai_image_status === "SUSPECTED_MANIPULATED" && <div className="text-[10px] text-red-600 flex items-center gap-1"><AlertTriangle className="w-2.5 h-2.5" />Suspected manipulated</div>}
                <div className="text-[10px] text-slate-400">Visual: {p.ai_visual_progress || "?"}%</div>
              </div>
            </div>
          ))}
          {photos.length === 0 && <div className="col-span-full text-sm text-slate-400 text-center py-6">No site evidence captured yet.</div>}
        </div>
      </div>
    </div>
  );
}