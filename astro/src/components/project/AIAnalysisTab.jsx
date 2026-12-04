import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { RiskBadge } from "@/components/Badges";
import { logAudit, notify, financialUtilization, formatINR } from "@/lib/guardian";
import { getLocalFindings, saveLocalFinding } from "@/lib/localData";
import { isDemoMode } from "@/lib/demoAuth";
import { Loader2, Sparkles, AlertTriangle, RefreshCw } from "lucide-react";

export default function AIAnalysisTab({ project, user, onReload }) {
  const [findings, setFindings] = useState([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);

  async function load() {
    setFindings(isDemoMode()
      ? getLocalFindings(project.project_code)
      : await base44.entities.AIFinding.filter({ project_id: project.project_code }));
  }
  useEffect(() => { load(); }, [project.project_code]);

  function buildCombinedDemoAnalysis() {
    const projectBills = getLocalFindings ? [] : [];
    const bills = JSON.parse(localStorage.getItem("guardian_demo_bills") || "[]").filter(bill => bill.project_id === project.project_code);
    const totalExpenditure = bills.reduce((sum, bill) => sum + Number(bill.total_amount || 0), 0);
    const vendorSpend = bills.reduce((map, bill) => {
      const vendor = bill.vendor || "Unknown Vendor";
      map[vendor] = (map[vendor] || 0) + Number(bill.total_amount || 0);
      return map;
    }, {});
    const expenditureRatio = project.sanctioned_amount ? (totalExpenditure / project.sanctioned_amount) * 100 : 0;
    const progressGap = Math.max(0, expenditureRatio - (project.physical_progress || 0));
    const findingsList = [];
    if (project.sanctioned_amount && expenditureRatio > (project.physical_progress || 0) + 20) {
      findingsList.push({
        category: "financial",
        severity: expenditureRatio > (project.physical_progress || 0) + 40 ? "HIGH" : "MEDIUM",
        reason: `The project is reported at ${project.physical_progress}% completion while cumulative expenditure is ${expenditureRatio.toFixed(0)}% of the sanctioned amount.`,
        evidence: `Total expenditure is ₹${(totalExpenditure || 0).toLocaleString('en-IN')} against a sanctioned limit of ₹${(project.sanctioned_amount || 0).toLocaleString('en-IN')}.`
      });
    }
    const riskScore = Math.min(100, Math.round(20 + progressGap * 0.7 + findingsList.filter(f => f.severity === "HIGH").length * 18 + findingsList.filter(f => f.severity === "MEDIUM").length * 10));
    const riskLevel = riskScore >= 75 ? "CRITICAL" : riskScore >= 50 ? "HIGH" : riskScore >= 25 ? "MEDIUM" : "LOW";
    const billValues = bills.map(bill => Number(bill.total_amount || 0)).filter(value => value > 0);
    const averageBill = billValues.length ? billValues.reduce((sum, value) => sum + value, 0) / billValues.length : 0;
    const averageDeviation = billValues.length
      ? billValues.reduce((sum, value) => sum + Math.abs(value - averageBill), 0) / billValues.length
      : 0;
    const mlScore = averageBill ? Math.min(100, Math.round((averageDeviation / averageBill) * 100)) : 0;
    const dynamicQuestion = findingsList.length
      ? `The project is currently reported at ${project.physical_progress}% completion while cumulative expenditure is ${expenditureRatio.toFixed(0)}% of the sanctioned amount. Please explain the expenditure pattern and provide supporting documents.`
      : null;

    return {
      risk_score: riskScore,
      risk_level: riskLevel,
      ml_isolation_forest: { score: mlScore, outlier: mlScore >= 60, threshold: 60 },
      summary: findingsList.length
        ? "The project requires clarification because expenditure and reported progress show a potentially unusual pattern. Manual verification of the supporting bills is recommended."
        : "The project was reviewed with bill aggregation and anomaly scoring; no major outlier was detected.",
      new_findings: findingsList,
      project_analysis: {
        total_bills: bills.length,
        total_expenditure: totalExpenditure,
        total_vendors: Object.keys(vendorSpend).length,
        vendor_spend: vendorSpend,
        average_bill_value: bills.length ? totalExpenditure / bills.length : 0,
        expenditure_ratio: expenditureRatio,
        project_progress: project.physical_progress,
        sanctioned_amount: project.sanctioned_amount || 0
      },
      question: dynamicQuestion,
      generated_reason: findingsList[0]?.reason || null,
      generated_risk_level: riskLevel
    };
  }

  async function runAnalysis() {
    setAnalyzing(true);
    try {
      if (isDemoMode()) {
        const data = buildCombinedDemoAnalysis();
        for (const finding of data.new_findings) {
          saveLocalFinding({
            project_id: project.project_code,
            category: finding.category,
            severity: finding.severity,
            reason: finding.reason,
            evidence: finding.evidence,
            recommended_action: "Manual verification required.",
            risk_score: data.risk_score,
            status: "new"
          });
        }
        setResult(data);
        await load();
        return;
      }
      const res = await base44.functions.invoke("aiGuardian", { action: "analyzeProject", project_id: project.project_code });
      const data = res.data;
      for (const f of (data.new_findings || [])) {
        await base44.entities.AIFinding.create({
          project_id: project.project_code,
          category: f.category,
          severity: f.severity,
          reason: f.reason,
          evidence: f.evidence,
          recommended_action: "Manual verification required.",
          risk_score: data.risk_score,
          status: "new"
        });
        await base44.entities.Warning.create({ project_id: project.project_code, finding_id: "auto", status: "new" });
        const qRes = await base44.functions.invoke("aiGuardian", { action: "generateQuestion", project_id: project.project_code, finding_reason: f.reason });
        await base44.entities.ClarificationQuestion.create({ project_id: project.project_code, question: qRes.data.question, status: "pending" });
        await notify("ai_anomaly", project.project_code, "AI anomaly detected", f.reason, f.severity === "CRITICAL" ? "critical" : "warning");
      }
      await base44.entities.Project.update(project.id, { risk_score: data.risk_score, risk_level: data.risk_level });
      await logAudit("ai_finding", "Project", project.project_code, "AI analysis run: " + (data.new_findings?.length || 0) + " new findings, risk " + data.risk_level);
      if (["HIGH", "CRITICAL"].includes(data.risk_level)) {
        await notify("high_risk", project.project_code, "High-risk project", project.name + " risk level " + data.risk_level, "critical");
      }
      setResult(data);
      await load();
      await onReload();
    } catch (e) { setResult({ error: e.message }); }
    setAnalyzing(false);
  }

  const util = financialUtilization(project.spent_amount, project.sanctioned_amount);
  const combined = result?.project_analysis || null;

  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-xl p-5 text-white">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-cyan-300 text-sm font-medium"><Sparkles className="w-4 h-4" /> Multi-Bill Project Analysis</div>
            <div className="text-xs text-slate-400 mt-1">Combines all uploaded and verified bills for project-level expenditure, material, and anomaly detection</div>
          </div>
          <button onClick={runAnalysis} disabled={analyzing} className="flex items-center gap-2 bg-cyan-500 hover:bg-cyan-600 disabled:opacity-50 rounded-lg px-4 py-2 text-sm font-medium">
            {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Run AI Analysis
          </button>
        </div>
        {result && !result.error && (
          <div className="mt-4 grid grid-cols-3 gap-4">
            <div><div className="text-xs text-slate-400">Risk Score</div><div className="text-2xl font-bold">{result.risk_score}/100</div></div>
            <div><div className="text-xs text-slate-400">Risk Level</div><div className="text-2xl font-bold">{result.risk_level}</div></div>
            <div><div className="text-xs text-slate-400">New Findings</div><div className="text-2xl font-bold">{result.new_findings?.length || 0}</div></div>
          </div>
        )}
        {result?.error && <div className="mt-3 text-red-300 text-sm">{result.error}</div>}
      </div>

      {combined && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-50 rounded-lg p-4">
            <div className="text-sm font-semibold text-slate-700 mb-2">Combined Bill Summary</div>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Total Bills</span><span>{combined.total_bills}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Total Expenditure</span><span>{formatINR(combined.total_expenditure)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Avg. Bill Value</span><span>{formatINR(combined.average_bill_value)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Vendors</span><span>{combined.total_vendors}</span></div>
            </div>
          </div>
          <div className="bg-slate-50 rounded-lg p-4">
            <div className="text-sm font-semibold text-slate-700 mb-2">Progress vs Expenditure</div>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Physical Progress</span><span>{project.physical_progress}%</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Cumulative Expenditure</span><span>{combined.expenditure_ratio.toFixed(1)}%</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Financial Utilization</span><span>{util.toFixed(1)}%</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Sanctioned</span><span>{formatINR(project.sanctioned_amount)}</span></div>
            </div>
          </div>
        </div>
      )}

      {result && !result.error && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-50 rounded-lg p-4">
            <div className="text-sm font-semibold text-slate-700 mb-2">ML Outlier Detection</div>
            <div className="flex items-end justify-between">
              <div>
                <div className="text-2xl font-bold text-slate-900">{result.ml_isolation_forest?.score ?? result.ml_outlier_score ?? 0}/100</div>
                <div className="text-xs text-slate-500">Isolation Forest-style anomaly score</div>
              </div>
              <span className={`text-xs font-medium px-2 py-1 rounded-full ${result.ml_isolation_forest?.outlier || result.ml_outlier_flag ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>
                {result.ml_isolation_forest?.outlier || result.ml_outlier_flag ? "Outlier flagged" : "Within range"}
              </span>
            </div>
          </div>
          <div className="bg-slate-50 rounded-lg p-4">
            <div className="text-sm font-semibold text-slate-700 mb-2">Generative AI Summary</div>
            <div className="text-sm leading-6 text-slate-600">{result.summary || "No narrative summary was returned."}</div>
          </div>
        </div>
      )}

      {combined && Object.keys(combined.material_totals || {}).length > 0 && (
        <div className="bg-slate-50 rounded-lg p-4">
          <div className="text-sm font-semibold text-slate-700 mb-3">Material Totals Across All Bills</div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(combined.material_totals).slice(0, 8).map(([material, qty]) => (
              <span key={material} className="text-xs bg-white border border-slate-200 rounded-full px-2.5 py-1 text-slate-700">{material}: {Number(qty).toLocaleString()}</span>
            ))}
          </div>
        </div>
      )}

      {result?.question && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4 text-sm text-indigo-800">
          <div className="font-medium mb-1">Dynamic Clarification Question</div>
          <div>{result.question}</div>
        </div>
      )}

      <div>
        <div className="text-sm font-semibold text-slate-700 mb-3">AI Findings ({findings.length || result?.new_findings?.length || 0})</div>
        <div className="space-y-3">
          {(result?.new_findings || findings).map((f, index) => (
            <div key={f.id || `finding-${index}`} className="border border-slate-200 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className={`w-4 h-4 ${f.severity === "CRITICAL" ? "text-red-500" : f.severity === "HIGH" ? "text-orange-500" : "text-amber-500"}`} />
                  <span className="text-xs font-medium uppercase text-slate-500">{f.category}</span>
                </div>
                <RiskBadge level={f.severity || result?.risk_level} />
              </div>
              <div className="text-sm text-slate-800">{f.reason}</div>
              {f.evidence && <div className="text-xs text-slate-500 mt-1">Evidence: {f.evidence}</div>}
              <div className="text-xs text-slate-500 mt-1">Recommended: {f.recommended_action || "Manual verification required."}</div>
              <div className="mt-2"><span className={`text-xs px-2 py-0.5 rounded-full ${f.status === "resolved" ? "bg-emerald-100 text-emerald-700" : f.status === "escalated" ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-600"}`}>{f.status || "new"}</span></div>
            </div>
          ))}
          {findings.length === 0 && !result?.new_findings?.length && <div className="text-sm text-slate-400 text-center py-6">No AI findings yet. Run analysis to detect anomalies.</div>}
        </div>
      </div>
    </div>
  );
}