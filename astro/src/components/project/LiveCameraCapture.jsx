import { useState, useRef, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { logAudit, notify } from "@/lib/guardian";
import { getDemoUser } from "@/lib/demoAuth";
import { saveLocalPhoto } from "@/lib/localData";
import { Camera, MapPin, Loader2, CheckCircle2, AlertTriangle, RefreshCw, Upload, ShieldCheck, ShieldAlert } from "lucide-react";

// Live site-photo capture using the device camera (getUserMedia). No gallery
// upload. GPS is acquired automatically via geolocation. The backend verifies
// image quality + GPS distance (Haversine). Poor-quality evidence cannot be
// submitted unless an authorized user explicitly overrides.
export default function LiveCameraCapture({ project, user, onSaved }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [phase, setPhase] = useState("idle"); // idle | previewing | captured | analyzing | done
  const [camError, setCamError] = useState("");
  const [gps, setGps] = useState(null);
  const [gpsState, setGpsState] = useState("idle"); // idle | acquiring | done | error
  const [capturedUrl, setCapturedUrl] = useState("");
  const [capturedFile, setCapturedFile] = useState(null);
  const [result, setResult] = useState(null);
  const [override, setOverride] = useState(false);

  const canOverride = ["PE", "PWD", "admin"].includes(user?.role);

  async function startCamera() {
    setCamError("");
    setPhase("previewing");
    setGpsState("acquiring");
    // acquire GPS in parallel
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => { setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, ts: new Date(pos.timestamp).toISOString() }); setGpsState("done"); },
        () => { setGpsState("error"); },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    } else { setGpsState("error"); }

    if (!navigator.mediaDevices || !window.isSecureContext) {
      setCamError("Camera access requires a secure browser context. Please open the app on localhost or via HTTPS.");
      setPhase("idle");
      return;
    }

    const constraintsList = [
      { video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
      { video: { facingMode: "environment" }, audio: false },
      { video: true, audio: false }
    ];

    let lastError = null;

    for (const constraints of constraintsList) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        stopCamera();
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        return;
      } catch (error) {
        lastError = error;
      }
    }

    if (lastError?.name === "NotAllowedError") {
      setCamError("Camera permission was denied. Please allow camera access and try again.");
    } else if (lastError?.name === "NotFoundError") {
      setCamError("No camera was detected on this device. Please connect a camera and try again.");
    } else {
      setCamError("Could not access camera. Please grant camera permission and ensure a camera is connected.");
    }
    setPhase("idle");
  }

  function stopCamera() {
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
  }

  function capture() {
    const v = videoRef.current, c = canvasRef.current;
    if (!v || !c) return;
    c.width = v.videoWidth || 1280;
    c.height = v.videoHeight || 720;
    c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
    c.toBlob(blob => {
      const url = URL.createObjectURL(blob);
      setCapturedUrl(url);
      setCapturedFile(new File([blob], "site-photo.jpg", { type: "image/jpeg" }));
      stopCamera();
      setPhase("captured");
    }, "image/jpeg", 0.9);
  }

  function retake() {
    setCapturedUrl("");
    setCapturedFile(null);
    setResult(null);
    setOverride(false);
    startCamera();
  }

  async function analyze() {
    if (!capturedFile) return;
    setPhase("analyzing");
    try {
      if (getDemoUser()) {
        const fileUrl = capturedUrl;
        setResult({
          file_url: fileUrl,
          gps_status: gps ? "VERIFIED" : "NO_PROJECT_GPS",
          image_quality_status: "VERIFIED",
          ai_image_status: "VERIFIED",
          ai_visual_progress: project.physical_progress,
          distance_meters: gps ? 0 : null,
          anomalies: []
        });
        setPhase("done");
        return;
      }
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file: capturedFile });
      const res = await base44.functions.invoke("aiGuardian", {
        action: "analyzeImage",
        project_id: project.project_code,
        file_url,
        latitude: gps?.lat, longitude: gps?.lng, gps_accuracy: gps?.accuracy
      });
      setResult({ ...res.data, file_url });
      setPhase("done");
    } catch (e) {
      setResult({ error: e.message });
      setPhase("done");
    }
  }

  async function submitEvidence() {
    if (!result?.file_url) return;
    try {
      if (getDemoUser()) {
        const photo = saveLocalPhoto({
          project_id: project.project_code,
          file_url: result.file_url,
          captured_at: gps?.ts || new Date().toISOString(),
          latitude: gps?.lat,
          longitude: gps?.lng,
          gps_status: result.gps_status,
          image_quality_status: result.image_quality_status,
          ai_visual_progress: result.ai_visual_progress,
          ai_image_status: result.ai_image_status,
          distance_meters: result.distance_meters
        });
        if (onSaved) onSaved(photo);
        setCapturedUrl(""); setCapturedFile(null); setResult(null); setOverride(false); setPhase("idle");
        return;
      }
      const photo = await base44.entities.SitePhoto.create({
        project_id: project.project_code,
        file_url: result.file_url,
        captured_at: gps?.ts || new Date().toISOString(),
        latitude: gps?.lat, longitude: gps?.lng, gps_accuracy: gps?.accuracy,
        project_latitude: result.project_latitude, project_longitude: result.project_longitude,
        distance_meters: result.distance_meters,
        gps_status: result.gps_status,
        ai_quality: result.ai_quality,
        image_quality_status: result.image_quality_status,
        ai_visual_progress: result.ai_visual_progress,
        is_duplicate: result.duplicate_status === "DUPLICATE",
        duplicate_status: result.duplicate_status,
        ai_image_status: result.ai_image_status,
        notes: result.note
      });
      await logAudit("evidence_capture", "SitePhoto", photo.id, "Live site photo captured with GPS + AI verification");
      if ((result.anomalies || []).length > 0) {
        await notify("photo_anomaly", project.project_code, "Site evidence anomaly", result.anomalies.join("; "), "warning");
      }
      if (onSaved) onSaved(photo);
      // reset
      setCapturedUrl(""); setCapturedFile(null); setResult(null); setOverride(false); setPhase("idle");
    } catch (e) { setResult({ error: e.message }); }
  }

  useEffect(() => () => stopCamera(), []);

  const qualityOk = !result || result.image_quality_status === "VERIFIED";
  const blocked = result && !qualityOk && !override;
  const gpsOk = result && ["VERIFIED"].includes(result.gps_status);
  const gpsWarn = result && ["WARNING", "NO_PROJECT_GPS"].includes(result.gps_status);

  return (
    <div className="bg-slate-50 rounded-lg p-4">
      <div className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2"><Camera className="w-4 h-4 text-cyan-600" /> Capture Live Site Photo</div>

      {phase === "idle" && (
        <div className="text-center py-6">
          <button onClick={startCamera} className="inline-flex items-center gap-2 bg-cyan-600 text-white px-5 py-3 rounded-lg hover:bg-cyan-700 font-medium text-sm">
            <Camera className="w-5 h-5" /> Capture Live Site Photo
          </button>
          <div className="text-xs text-slate-500 mt-2">Uses the device camera + GPS. Gallery upload is disabled for site verification.</div>
          {camError && <div className="mt-3 text-sm text-red-600 flex items-center gap-2 justify-center"><AlertTriangle className="w-4 h-4" />{camError}</div>}
        </div>
      )}

      {(phase === "previewing" || phase === "analyzing") && (
        <div className="relative bg-black rounded-lg overflow-hidden">
          <video ref={videoRef} className="w-full h-64 object-cover" playsInline muted />
          <canvas ref={canvasRef} className="hidden" />
          <div className="absolute top-2 left-2 bg-black/60 text-white text-xs px-2 py-1 rounded flex items-center gap-1">
            <span className={"w-2 h-2 rounded-full " + (phase === "previewing" ? "bg-red-500 animate-pulse" : "bg-amber-400")} /> {phase === "previewing" ? "LIVE CAMERA" : "ANALYZING…"}
          </div>
          <div className="absolute top-2 right-2 bg-black/60 text-white text-xs px-2 py-1 rounded flex items-center gap-1">
            <MapPin className="w-3 h-3" /> GPS: {gpsState === "acquiring" ? "Acquiring…" : gpsState === "done" ? `±${(gps?.accuracy || 0).toFixed(0)}m` : "Unavailable"}
          </div>
          {phase === "previewing" && (
            <div className="absolute bottom-3 inset-x-0 flex justify-center">
              <button onClick={capture} disabled={gpsState === "acquiring"} className="inline-flex items-center gap-2 bg-white text-slate-900 px-5 py-2.5 rounded-full font-medium text-sm hover:bg-slate-100 disabled:opacity-50">
                <Camera className="w-4 h-4" /> Capture Photo
              </button>
            </div>
          )}
          {phase === "analyzing" && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white text-sm"><Loader2 className="w-6 h-6 animate-spin mr-2" /> AI verifying image + GPS…</div>
          )}
        </div>
      )}

      {phase === "captured" && (
        <div className="space-y-3">
          <img src={capturedUrl} alt="captured" className="w-full h-64 object-cover rounded-lg" />
          <div className="text-xs text-slate-600 flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-cyan-600" /> {gps ? `${gps.lat.toFixed(6)}, ${gps.lng.toFixed(6)} (±${gps.accuracy.toFixed(0)}m)` : "GPS unavailable"} · {gps?.ts ? new Date(gps.ts).toLocaleString() : new Date().toLocaleString()}</div>
          <button onClick={analyze} className="inline-flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-lg text-sm hover:bg-slate-800">
            <ShieldCheck className="w-4 h-4" /> Run AI Quality + GPS Check
          </button>
        </div>
      )}

      {phase === "done" && result && (
        <div className="space-y-3">
          <img src={capturedUrl} alt="captured" className="w-full h-48 object-cover rounded-lg" />
          {result.error ? (
            <div className="bg-red-50 border border-red-200 rounded p-3 text-sm text-red-700 flex items-center gap-2"><AlertTriangle className="w-4 h-4" />{result.error}</div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <StatusRow label="Photo Quality" ok={qualityOk} value={result.image_quality_status} />
                <StatusRow label="GPS Verification" ok={gpsOk} warn={gpsWarn} value={result.gps_status} extra={result.distance_meters != null ? `${result.distance_meters} m` : ""} />
                <StatusRow label="Duplicate Check" ok={result.duplicate_status === "CLEAN"} value={result.duplicate_status} />
                <StatusRow label="AI Authenticity" ok={result.ai_image_status === "AUTHENTIC"} value={result.ai_image_status} />
              </div>
              {result.ai_visual_progress != null && <div className="text-xs text-slate-600">AI visual progress estimate: <strong>{result.ai_visual_progress}%</strong> (reported: {project.physical_progress}%)</div>}
              {(result.anomalies || []).length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded p-3 text-xs text-amber-800 space-y-1">
                  {result.anomalies.map((a, i) => <div key={i} className="flex items-start gap-1.5"><AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />{a}</div>)}
                </div>
              )}
              {blocked ? (
                <div className="bg-red-50 border border-red-200 rounded p-3 text-sm text-red-700">
                  Evidence quality insufficient. Please retake before submitting.
                  {canOverride && (
                    <label className="flex items-center gap-2 mt-2 text-xs text-slate-600">
                      <input type="checkbox" checked={override} onChange={e => setOverride(e.target.checked)} /> Authorized override — submit anyway (recorded in audit log)
                    </label>
                  )}
                </div>
              ) : (
                <div className="bg-emerald-50 border border-emerald-200 rounded p-3 text-sm text-emerald-700 flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Photo quality verified.</div>
              )}
              <div className="flex gap-2">
                <button onClick={retake} className="inline-flex items-center gap-2 border border-slate-300 text-slate-700 px-4 py-2 rounded-lg text-sm hover:bg-white"><RefreshCw className="w-4 h-4" /> Retake Photo</button>
                <button onClick={submitEvidence} disabled={blocked} className="inline-flex items-center gap-2 bg-cyan-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-cyan-700 disabled:opacity-50"><Upload className="w-4 h-4" /> Submit Evidence</button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function StatusRow({ label, ok, warn, value, extra }) {
  const tone = ok ? "text-emerald-700" : warn ? "text-amber-700" : "text-red-700";
  const Icon = ok ? CheckCircle2 : warn ? ShieldAlert : AlertTriangle;
  return (
    <div className="flex items-center justify-between bg-white border border-slate-200 rounded px-2.5 py-1.5">
      <span className="text-xs text-slate-500">{label}</span>
      <span className={`text-xs font-semibold flex items-center gap-1 ${tone}`}><Icon className="w-3.5 h-3.5" />{value}{extra && <span className="text-slate-400 font-normal">· {extra}</span>}</span>
    </div>
  );
}