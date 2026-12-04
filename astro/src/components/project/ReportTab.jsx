import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { formatINR, financialUtilization, statusLabel } from "@/lib/guardian";
import { RiskBadge } from "@/components/Badges";
import { Image } from "@/components/ui/image";
import { Loader2, FileDown, FileText, CheckCircle2, AlertTriangle } from "lucide-react";
import { jsPDF } from "jspdf";
import { getDemoUser } from "@/lib/demoAuth";
import { getLocalBills, getLocalDashboard, getLocalPhotos, getLocalReviews, getLocalQuestions } from "@/lib/localData";

export default function ReportTab({ project }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  async function loadAll() {
    if (getDemoUser()) {
      const dashboard = getLocalDashboard(getDemoUser());
      setData({
        bills: getLocalBills(project.project_code),
        photos: getLocalPhotos(project.project_code),
        findings: dashboard.findings.filter(finding => finding.project_id === project.project_code),
        reviews: getLocalReviews(project.project_code),
        responses: [],
        questions: getLocalQuestions([project.project_code])
      });
      setLoading(false);
      return;
    }
    const [bills, photos, findings, reviews, responses] = await Promise.all([
      base44.entities.Bill.filter({ project_id: project.project_code }),
      base44.entities.SitePhoto.filter({ project_id: project.project_code }),
      base44.entities.AIFinding.filter({ project_id: project.project_code }),
      base44.entities.IAReview.filter({ project_id: project.project_code }),
      base44.entities.ManagerResponse.filter({ project_id: project.project_code }),
    ]);
    setData({ bills, photos, findings, reviews, responses });
    setLoading(false);
  }
  useEffect(() => { loadAll(); }, [project.project_code]);

  async function runFinalAudit() {
    setRunning(true);
    try {
      if (getDemoUser()) {
        setData(current => ({
          ...current,
          audit: {
            ai_evidence_score: Math.max(0, 100 - (current.findings.length * 10) - (current.questions?.length || 0) * 5),
            bills_count: current.bills.length,
            photos_count: current.photos.length,
            unresolved_findings: current.findings.filter(finding => finding.status !== "resolved").length
          }
        }));
        setRunning(false);
        return;
      }
      const res = await base44.functions.invoke("aiGuardian", { action: "finalAudit", project_id: project.project_code });
      setData(d => ({ ...d, audit: res.data }));
    } catch (e) { alert(e.message); }
    setRunning(false);
  }

  function downloadPDF() {
    const doc = new jsPDF();
    let y = 15;
    doc.setFontSize(16); doc.setFont(undefined, "bold");
    doc.text("AI Project Guardian — Final Evidence Report", 14, y); y += 8;
    doc.setFontSize(9); doc.setFont(undefined, "normal");
    doc.text("Prototype · Fictional sample data · AI assists, humans decide", 14, y); y += 10;

    doc.setFontSize(12); doc.setFont(undefined, "bold"); doc.text("Project Summary", 14, y); y += 6;
    doc.setFontSize(9); doc.setFont(undefined, "normal");
    const lines = [
      "Project Code: " + project.project_code,
      "Name: " + project.name,
      "District: " + project.district + " · Constituency: " + project.constituency,
      "Category: " + (project.category || "—"),
      "Status: " + statusLabel(project.status),
      "Start: " + (project.start_date || "—") + " · Completion: " + (project.completion_date || "—"),
      "Sanctioned: " + formatINR(project.sanctioned_amount) + " · Spent: " + formatINR(project.spent_amount) + " · Balance: " + formatINR(project.sanctioned_amount - project.spent_amount),
      "Physical Progress: " + project.physical_progress + "% · Financial Utilization: " + financialUtilization(project.spent_amount, project.sanctioned_amount).toFixed(1) + "%",
      "Risk Level: " + project.risk_level + " · Risk Score: " + project.risk_score + "/100",
    ];
    lines.forEach(l => { doc.text(l, 14, y); y += 5; });
    y += 4;

    doc.setFontSize(12); doc.setFont(undefined, "bold"); doc.text("Bills (" + (data?.bills.length || 0) + ")", 14, y); y += 6;
    doc.setFontSize(9); doc.setFont(undefined, "normal");
    (data?.bills || []).forEach(b => { doc.text(b.bill_number + " — " + (b.vendor || "—") + " — " + formatINR(b.total_amount) + " — " + b.validation_status, 14, y); y += 5; });
    y += 4;

    doc.setFontSize(12); doc.setFont(undefined, "bold"); doc.text("AI Findings (" + (data?.findings.length || 0) + ")", 14, y); y += 6;
    doc.setFontSize(9); doc.setFont(undefined, "normal");
    (data?.findings || []).forEach(f => {
      doc.text("[" + f.severity + "] " + f.category + ": " + f.reason, 14, y); y += 5;
      if (y > 270) { doc.addPage(); y = 15; }
    });
    y += 4;

    doc.setFontSize(12); doc.setFont(undefined, "bold"); doc.text("IA Reviews (" + (data?.reviews.length || 0) + ")", 14, y); y += 6;
    doc.setFontSize(9); doc.setFont(undefined, "normal");
    (data?.reviews || []).forEach(r => { doc.text(r.decision.replace(/_/g, " ") + " — " + (r.comments || ""), 14, y); y += 5; });

    doc.save(project.project_code + "_report.pdf");
  }

  if (loading) return <div className="flex justify-center py-10"><div className="w-6 h-6 border-4 border-slate-200 border-t-cyan-600 rounded-full animate-spin" /></div>;

  const audit = data?.audit;
  const util = financialUtilization(project.spent_amount, project.sanctioned_amount);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-slate-700">Final Evidence Report</div>
          <div className="text-xs text-slate-500">Complete project audit summary with AI evidence score</div>
        </div>
        <div className="flex gap-2">
          <button onClick={runFinalAudit} disabled={running} className="flex items-center gap-2 bg-slate-900 text-white text-sm rounded-lg px-3 py-2 hover:bg-slate-800 disabled:opacity-50">
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />} Run Final AI Audit
          </button>
          <button onClick={downloadPDF} className="flex items-center gap-2 bg-cyan-600 text-white text-sm rounded-lg px-3 py-2 hover:bg-cyan-700">
            <FileDown className="w-4 h-4" /> Download PDF
          </button>
        </div>
      </div>

      {audit && (
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-xl p-5 text-white">
          <div className="text-cyan-300 text-sm font-medium mb-3">Project Completion Summary</div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div><div className="text-xs text-slate-400">AI Evidence Score</div><div className="text-xl font-bold">{audit.ai_evidence_score}/100</div></div>
            <div><div className="text-xs text-slate-400">Bills</div><div className="text-xl font-bold">{audit.bills_count}</div></div>
            <div><div className="text-xs text-slate-400">Site Photos</div><div className="text-xl font-bold">{audit.photos_count}</div></div>
            <div><div className="text-xs text-slate-400">Unresolved Findings</div><div className="text-xl font-bold text-orange-300">{audit.unresolved_findings}</div></div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-50 rounded-lg p-4">
          <div className="text-sm font-semibold text-slate-700 mb-2">Payment Summary</div>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">Total Bills</span><span>{data.bills.length}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Total Billed</span><span>{formatINR(data.bills.reduce((s, b) => s + (b.total_amount || 0), 0))}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Valid</span><span className="text-emerald-600">{data.bills.filter(b => b.validation_status === "valid").length}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Flagged</span><span className="text-orange-600">{data.bills.filter(b => b.anomalies?.length).length}</span></div>
          </div>
        </div>
        <div className="bg-slate-50 rounded-lg p-4">
          <div className="text-sm font-semibold text-slate-700 mb-2">AI Analysis & Risk</div>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between items-center"><span className="text-slate-500">Risk Level</span><RiskBadge level={project.risk_level} score={project.risk_score} /></div>
            <div className="flex justify-between"><span className="text-slate-500">Total Findings</span><span>{data.findings.length}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Resolved</span><span className="text-emerald-600">{data.findings.filter(f => f.status === "resolved").length}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">IA Reviews</span><span>{data.reviews.length}</span></div>
          </div>
        </div>
      </div>

      <div>
        <div className="text-sm font-semibold text-slate-700 mb-2">Before / After Photos</div>
        <div className="grid grid-cols-2 gap-3">
          {[...data.photos].sort((a, b) => new Date(a.captured_at) - new Date(b.captured_at)).slice(0, 2).map(p => (
            <div key={p.id}>
              <Image src={p.file_url} className="w-full h-40 rounded-lg" fittingType="fill" />
              <div className="text-xs text-slate-500 mt-1">{new Date(p.captured_at).toLocaleDateString()} · {p.ai_visual_progress || "?"}%</div>
            </div>
          ))}
          {data.photos.length < 2 && <div className="text-sm text-slate-400">Insufficient photos for comparison.</div>}
        </div>
      </div>

      <div>
        <div className="text-sm font-semibold text-slate-700 mb-2">Audit Trail</div>
        <div className="space-y-1 text-xs text-slate-600 max-h-48 overflow-y-auto bg-slate-50 rounded-lg p-3">
          {data.reviews.map(r => <div key={r.id}><AlertTriangle className="w-3 h-3 inline mr-1" />{new Date(r.created_date).toLocaleString()} — {r.decision.replace(/_/g, " ")} by {r.reviewer_name}</div>)}
          {data.responses.map(r => <div key={r.id}><FileText className="w-3 h-3 inline mr-1" />{new Date(r.created_date).toLocaleString()} — PM response, AI: {r.ai_evaluation}</div>)}
          {data.findings.map(f => <div key={f.id}><AlertTriangle className="w-3 h-3 inline mr-1" />{new Date(f.created_date).toLocaleString()} — {f.category} finding ({f.status})</div>)}
        </div>
      </div>
    </div>
  );
}