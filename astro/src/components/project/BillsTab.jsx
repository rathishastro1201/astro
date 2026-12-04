import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { formatINR, logAudit, notify } from "@/lib/guardian";
import { getDemoUser } from "@/lib/demoAuth";
import { getLocalBills, saveLocalBill, saveLocalQuestion } from "@/lib/localData";
import { Upload, FileText, AlertTriangle, CheckCircle2, Loader2, MessageSquarePlus } from "lucide-react";

// Bills & OCR tab — real OCR (vision LLM reads the uploaded bill image) extracts
// fields, validates math/tax/duplicate/suspicious, and when an anomaly is found
// an AI clarification question is generated automatically AFTER the bill is saved.
export default function BillsTab({ project, user, onReload }) {
  const [bills, setBills] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [billAmount, setBillAmount] = useState("");

  async function loadBills() {
    if (getDemoUser()) {
      setBills(getLocalBills(project.project_code));
      return;
    }
    try { setBills(await base44.entities.Bill.filter({ project_id: project.project_code })); }
    catch { setBills([]); }
  }
  useEffect(() => { loadBills(); }, [project.project_code]);

  async function handleFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true); setResult(null);
    try {
      if (getDemoUser()) {
        const totalAmount = Number(billAmount || 0);
        const remainingAmount = Math.max(0, (project.sanctioned_amount || 0) - (project.spent_amount || 0));
        const amountMismatch = totalAmount > remainingAmount;
        const existingBills = getLocalBills(project.project_code);
        const duplicateBill = existingBills.some(existing =>
          existing.file_name === file.name ||
          (Number(existing.total_amount) === totalAmount && totalAmount > 0 && existing.vendor === file.name)
        );
        const reasons = [];
        if (amountMismatch) reasons.push(`Bill amount ${formatINR(totalAmount)} exceeds the remaining sanctioned balance of ${formatINR(remainingAmount)}.`);
        if (duplicateBill) reasons.push(`This bill appears to have already been submitted: ${file.name}.`);
        const mismatchReason = reasons.join(" ");
        const hasAnomaly = reasons.length > 0;
        const bill = saveLocalBill({
          project_id: project.project_code,
          bill_number: "DEMO-BILL-" + Date.now(),
          vendor: file.name,
          total_amount: totalAmount,
          file_name: file.name,
          file_type: file.type,
          file_url: URL.createObjectURL(file),
          anomaly_status: hasAnomaly ? "WARNING" : "VALID",
          validation_status: duplicateBill ? "duplicate" : amountMismatch ? "calculation_mismatch" : "valid",
          ocr_status: "demo",
          is_valid_document: true,
          amount_mismatch: amountMismatch,
          duplicate_status: duplicateBill ? "DUPLICATE" : "UNIQUE",
          duplicate_bill: duplicateBill,
          mismatch_reason: mismatchReason,
          mismatch_severity: hasAnomaly ? "HIGH" : "LOW",
          uploaded_at: new Date().toISOString()
        });
        let question = null;
        if (hasAnomaly) {
          const questionText = amountMismatch && duplicateBill
            ? `This bill exceeds the remaining sanctioned amount and appears to be already submitted. Please explain the amount difference and confirm whether this is a duplicate submission.`
            : amountMismatch
              ? `Why does this bill exceed the remaining sanctioned amount by ${formatINR(totalAmount - remainingAmount)}? Please provide approval or correction details.`
              : `This bill appears to have already been submitted. Please confirm whether ${file.name} is a duplicate or provide the corrected bill.`;
          question = saveLocalQuestion({
            project_id: project.project_code,
            bill_id: bill.id,
            question: questionText,
            reason: mismatchReason,
            evidence: `Bill: ${formatINR(totalAmount)} · Remaining: ${formatINR(remainingAmount)}`,
            risk_level: "HIGH",
            status: "pending",
            generated_date: new Date().toISOString()
          });
        }
        setResult({ success: true, bill_status: hasAnomaly ? "WARNING" : "VALID", bill, ocr: { bill_number: bill.bill_number, vendor_name: file.name, total_amount: totalAmount }, anomalies: reasons, question: question?.question, questionCreated: !!question });
        await loadBills();
        if (onReload) await onReload();
        setUploading(false);
        if (e.target) e.target.value = "";
        return;
      }
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      setAnalyzing(true);
      const res = await base44.functions.invoke("aiGuardian", { action: "analyzeBill", project_id: project.project_code, file_url });
      const data = res.data;
      if (!data.is_valid_document) {
        setResult({ error: data.message });
        await notify("invalid_bill", project.project_code, "Invalid document uploaded", data.message, "warning");
        await logAudit("bill_rejection", "Bill", project.project_code, "Invalid document uploaded");
      } else {
        const ocr = data.ocr_data || {};
        const bill = await base44.entities.Bill.create({
          project_id: project.project_code,
          bill_number: ocr.bill_number || "BILL-" + Date.now(),
          invoice_number: ocr.invoice_number || "",
          invoice_date: ocr.invoice_date || ocr.bill_date || null,
          vendor: ocr.vendor_name || "",
          vendor_address: ocr.vendor_address || "",
          gst_number: ocr.gst_number || "",
          quantity: ocr.items?.[0]?.quantity || 0,
          unit: ocr.items?.[0]?.unit || "",
          rate: ocr.items?.[0]?.unit_price || 0,
          subtotal: ocr.subtotal || 0,
          tax: ocr.tax || 0,
          total_amount: ocr.total_amount || 0,
          payment_ref: ocr.payment_ref || "",
          items: ocr.items || [],
          file_url, file_type: file.type,
          ocr_data: ocr,
          ocr_text: ocr.ocr_text || "",
          ocr_status: data.ocr_status || "completed",
          validation_status: data.bill_status === "VALID" ? "valid" : data.bill_status === "WARNING" ? "warning" : data.bill_status === "SUSPICIOUS" ? "suspicious" : data.bill_status === "CRITICAL" ? "critical" : "valid",
          anomaly_status: data.bill_status || "VALID",
          anomalies: data.anomalies || [],
          is_valid_document: true
        });
        await logAudit("bill_upload", "Bill", bill.id, "Bill uploaded, OCR processed (" + (data.bill_status || "VALID") + ")");

        // AI question generated ONLY after bill processing when an anomaly exists
        let questionCreated = null;
        if (data.generated_question) {
          questionCreated = await base44.entities.ClarificationQuestion.create({
            project_id: project.project_code,
            bill_id: bill.id,
            question: data.generated_question,
            reason: data.generated_reason || (data.anomalies || []).join("; "),
            evidence: ocr.ocr_text ? ocr.ocr_text.slice(0, 500) : "",
            risk_level: data.generated_risk_level || "MEDIUM",
            generated_date: new Date().toISOString(),
            status: "pending"
          });
          await logAudit("ai_question", "ClarificationQuestion", questionCreated.id, "AI clarification generated after bill upload");
          await notify("ai_question", project.project_code, "AI clarification required", data.generated_question, data.generated_risk_level === "CRITICAL" || data.generated_risk_level === "HIGH" ? "critical" : "warning");
        }
        setResult({ success: true, bill, ocr, field_status: data.field_status, anomalies: data.anomalies, bill_status: data.bill_status, question: data.generated_question, questionCreated: !!questionCreated });
        await loadBills();
        if (onReload) await onReload();
      }
    } catch (err) { setResult({ error: err.message }); }
    setUploading(false); setAnalyzing(false);
    if (e.target) e.target.value = "";
  }

  const canEdit = getDemoUser() || ["PE", "PWD", "admin"].includes(user?.role);
  const statusTone = { VALID: "bg-emerald-100 text-emerald-700", WARNING: "bg-amber-100 text-amber-700", SUSPICIOUS: "bg-orange-100 text-orange-700", CRITICAL: "bg-red-100 text-red-700", INVALID: "bg-slate-200 text-slate-700" };

  return (
    <div className="space-y-5">
      {canEdit && (
        <div className="bg-slate-50 rounded-lg p-4">
          <div className="text-sm font-semibold text-slate-700 mb-3">Upload Bill / Invoice</div>
          <div className="mb-3">
            <label className="text-xs font-medium text-slate-600">Bill total amount</label>
            <input type="number" min="0" value={billAmount} onChange={e => setBillAmount(e.target.value)} placeholder="Enter amount for mismatch check"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-cyan-400" />
            <div className="text-xs text-slate-400 mt-1">Remaining sanctioned balance: {formatINR(Math.max(0, (project.sanctioned_amount || 0) - (project.spent_amount || 0)))}</div>
          </div>
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-lg py-8 cursor-pointer hover:border-cyan-400 hover:bg-cyan-50/30 transition-colors">
            {uploading || analyzing ? <Loader2 className="w-8 h-8 text-cyan-600 animate-spin" /> : <Upload className="w-8 h-8 text-slate-400" />}
            <span className="text-sm text-slate-500 mt-2">{uploading ? "Uploading..." : analyzing ? "Running real OCR + validation..." : "Click to upload bill image or PDF"}</span>
            <span className="text-xs text-slate-400 mt-1">Real OCR extracts fields · AI validates · generates question if anomaly</span>
            <input type="file" accept="image/*,application/pdf" className="hidden" onChange={handleFile} disabled={uploading || analyzing} />
          </label>

          {result?.error && <div className="mt-3 bg-red-50 border border-red-200 rounded p-3 text-sm text-red-700 flex items-center gap-2"><AlertTriangle className="w-4 h-4" />{result.error}</div>}
          {result?.success && (
            <div className="mt-3 space-y-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${statusTone[result.bill_status] || statusTone.VALID}`}>{result.bill_status}</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span className="text-sm text-slate-600">Bill processed · OCR complete</span>
              </div>
              {result.ocr && <OcrReviewTable ocr={result.ocr} fieldStatus={result.field_status} />}
              {result.anomalies?.length > 0 && (
                <div className="bg-orange-50 border border-orange-200 rounded p-3 text-sm text-orange-700">
                  <div className="font-medium mb-1">Anomalies detected:</div>
                  <ul className="list-disc list-inside space-y-0.5">{result.anomalies.map((a, i) => <li key={i}>{a}</li>)}</ul>
                </div>
              )}
              {result.question && (
                <div className="bg-indigo-50 border border-indigo-200 rounded p-3 text-sm text-indigo-800">
                  <div className="flex items-center gap-2 font-medium mb-1"><MessageSquarePlus className="w-4 h-4" /> AI Clarification Generated</div>
                  <div>{result.question}</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div>
        <div className="text-sm font-semibold text-slate-700 mb-3">Uploaded Bills ({bills.length})</div>
        <div className="space-y-2">
          {bills.map(b => (
            <div key={b.id} className="border border-slate-200 rounded-lg p-3 flex items-start gap-3">
              <FileText className="w-5 h-5 text-slate-400 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-slate-800">{b.bill_number}</span>
                  {b.invoice_number && <span className="text-xs text-slate-500">Inv: {b.invoice_number}</span>}
                  {b.gst_number && <span className="text-xs text-slate-500">GST: {b.gst_number}</span>}
                  <span className={`text-xs px-2 py-0.5 rounded-full ${statusTone[b.anomaly_status] || "bg-emerald-100 text-emerald-700"}`}>{b.anomaly_status || b.validation_status || "valid"}</span>
                  {b.ocr_status && <span className="text-xs text-slate-400">OCR: {b.ocr_status}</span>}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">{b.vendor || "—"} · {formatINR(b.total_amount)}{(b.items?.length || 0) > 0 && ` · ${b.items.length} item(s)`}</div>
                {b.anomalies?.length > 0 && <div className="mt-1 text-xs text-orange-700">{b.anomalies.join(" · ")}</div>}
              </div>
              {b.file_url && <a href={b.file_url} target="_blank" rel="noreferrer" className="text-xs text-cyan-600 hover:underline">View</a>}
            </div>
          ))}
          {bills.length === 0 && <div className="text-sm text-slate-400 text-center py-6">No bills uploaded yet. Upload a bill to trigger OCR + AI analysis.</div>}
        </div>
      </div>
    </div>
  );
}

function OcrReviewTable({ ocr, fieldStatus }) {
  const rows = [
    ["Invoice No", ocr.invoice_number],
    ["Bill No", ocr.bill_number],
    ["Invoice Date", ocr.invoice_date],
    ["Vendor", ocr.vendor_name],
    ["Vendor Address", ocr.vendor_address],
    ["GST Number", ocr.gst_number],
    ["Subtotal", ocr.subtotal != null ? formatINR(ocr.subtotal) : ""],
    ["Tax", ocr.tax != null ? formatINR(ocr.tax) : ""],
    ["Total", ocr.total_amount != null ? formatINR(ocr.total_amount) : ""]
  ];
  const items = Array.isArray(ocr.items) ? ocr.items : [];
  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden">
      <div className="bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">OCR EXTRACTED FIELDS</div>
      <table className="w-full text-sm">
        <tbody>
          {rows.filter(r => r[1]).map((r, i) => {
            const key = r[0] === "Invoice No" ? "invoice_number" : r[0] === "Vendor" ? "vendor_name" : r[0] === "GST Number" ? "gst_number" : r[0] === "Total" ? "total_amount" : r[0] === "Subtotal" ? "subtotal" : "";
            const st = fieldStatus?.[key];
            return (
              <tr key={i} className="border-t border-slate-100">
                <td className="px-3 py-1.5 text-xs text-slate-500 w-1/3">{r[0]}</td>
                <td className="px-3 py-1.5 text-slate-800">{r[1]}</td>
                <td className="px-3 py-1.5 text-right">
                  {st === "Valid" && <span className="text-xs text-emerald-600 font-medium">Valid</span>}
                  {st === "Check" && <span className="text-xs text-amber-600 font-medium">Check</span>}
                  {st === "Invalid" && <span className="text-xs text-red-600 font-medium">Invalid</span>}
                </td>
              </tr>
            );
          })}
          {items.map((it, i) => (
            <tr key={"it" + i} className="border-t border-slate-100">
              <td className="px-3 py-1.5 text-xs text-slate-500">Item: {it.name || ""}</td>
              <td className="px-3 py-1.5 text-slate-800">{it.quantity} {it.unit} × {formatINR(it.unit_price)} = {formatINR(it.amount)}</td>
              <td className="px-3 py-1.5 text-right"><span className="text-xs text-emerald-600 font-medium">Valid</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}