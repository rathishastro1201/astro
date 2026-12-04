import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { formatINR, financialUtilization } from "@/lib/guardian";
import { getLocalBills, getLocalPhotos, getLocalFindings } from "@/lib/localData";
import { Wallet, MapPin, User, Calendar } from "lucide-react";

export default function OverviewTab({ project, user }) {
  const [bills, setBills] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [findings, setFindings] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const [billData, photoData, findingData] = await Promise.all([
          base44.entities.Bill.filter({ project_id: project.project_code }),
          base44.entities.SitePhoto.filter({ project_id: project.project_code }),
          base44.entities.AIFinding.filter({ project_id: project.project_code })
        ]);
        setBills(billData || []);
        setPhotos(photoData || []);
        setFindings(findingData || []);
      } catch {
        setBills(getLocalBills(project.project_code));
        setPhotos(getLocalPhotos(project.project_code));
        setFindings(getLocalFindings(project.project_code));
      }
    })();
  }, [project.project_code]);

  const util = financialUtilization(project.spent_amount, project.sanctioned_amount);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-50 rounded-lg p-4">
          <div className="text-sm font-semibold text-slate-700 mb-3">Financial Summary</div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">Sanctioned Amount</span><span className="font-medium">{formatINR(project.sanctioned_amount)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Released Amount</span><span className="font-medium">{formatINR(project.released_amount)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Amount Spent</span><span className="font-medium">{formatINR(project.spent_amount)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Balance</span><span className="font-medium">{formatINR(project.sanctioned_amount - project.spent_amount)}</span></div>
            <div className="flex justify-between pt-2 border-t border-slate-200"><span className="text-slate-500">Financial Utilization</span><span className="font-semibold text-cyan-700">{util.toFixed(1)}%</span></div>
          </div>
          <div className="w-full h-2 bg-slate-200 rounded-full mt-3 overflow-hidden">
            <div className="h-full bg-cyan-500" style={{ width: Math.min(100, util) + "%" }} />
          </div>
        </div>
        <div className="bg-slate-50 rounded-lg p-4">
          <div className="text-sm font-semibold text-slate-700 mb-3">Project Details</div>
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2"><MapPin className="w-4 h-4 text-slate-400" /><span className="text-slate-500">Location:</span><span>{project.location_lat?.toFixed(4)}, {project.location_lng?.toFixed(4)}</span></div>
            <div className="flex items-center gap-2"><User className="w-4 h-4 text-slate-400" /><span className="text-slate-500">MP:</span><span>{project.mp_name || "—"}</span></div>
            <div className="flex items-center gap-2"><Calendar className="w-4 h-4 text-slate-400" /><span className="text-slate-500">Start:</span><span>{project.start_date || "—"}</span></div>
            <div className="flex items-center gap-2"><Wallet className="w-4 h-4 text-slate-400" /><span className="text-slate-500">Category:</span><span>{project.category || "—"}</span></div>
            <div className="flex items-center gap-2"><span className="text-slate-500">Stage:</span><span className="font-medium">{project.current_stage || "—"}</span></div>
          </div>
        </div>
      </div>

      {project.description && <div className="bg-slate-50 rounded-lg p-4"><div className="text-sm font-semibold text-slate-700 mb-2">Description</div><p className="text-sm text-slate-600">{project.description}</p></div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-3 text-center"><div className="text-2xl font-bold text-slate-900">{bills.length}</div><div className="text-xs text-slate-500">Bills</div></div>
        <div className="bg-white border border-slate-200 rounded-lg p-3 text-center"><div className="text-2xl font-bold text-slate-900">{photos.length}</div><div className="text-xs text-slate-500">Site Photos</div></div>
        <div className="bg-white border border-slate-200 rounded-lg p-3 text-center"><div className="text-2xl font-bold text-orange-600">{findings.length}</div><div className="text-xs text-slate-500">AI Findings</div></div>
        <div className="bg-white border border-slate-200 rounded-lg p-3 text-center"><div className="text-2xl font-bold text-emerald-600">{findings.filter(f => f.status === "resolved").length}</div><div className="text-xs text-slate-500">Resolved</div></div>
      </div>
    </div>
  );
}