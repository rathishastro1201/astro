import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { logAudit, notify } from "@/lib/guardian";
import { Mail, MessageSquare, Settings as SettingsIcon, Save, Loader2 } from "lucide-react";

export default function Settings() {
  const [config, setConfig] = useState({
    progressThreshold: 10,
    gpsThreshold: 0.5,
    expenditureThreshold: 20,
    emailRecipient: "rathishastro1201@gmail.com",
    smsRecipient: "9342423998",
    enableEmail: true,
    enableSms: true,
  });
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState(null);

  function save() {
    localStorage.setItem("guardian_config", JSON.stringify(config));
    setSaving(true);
    setTimeout(() => setSaving(false), 800);
  }

  async function testEmail() {
    setTestResult({ type: "email", loading: true });
    try {
      await base44.integrations.Core.SendEmail({
        to: config.emailRecipient,
        subject: "AI Project Guardian — Test Notification",
        body: "This is a test notification from AI Project Guardian prototype. High-risk project alerts will be sent to this address."
      });
      setTestResult({ type: "email", ok: "Test email sent to " + config.emailRecipient });
      await logAudit("settings", "Settings", "email_test", "Test email sent");
    } catch (e) { setTestResult({ type: "email", error: e.message }); }
  }

  function testSms() {
    setTestResult({ type: "sms", ok: "High-risk project notification simulated successfully to " + config.smsRecipient });
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500 mt-1">Anomaly thresholds and notification configuration</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-4"><SettingsIcon className="w-4 h-4" /> Anomaly Thresholds</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs text-slate-500">Progress vs Visual Diff (%)</label>
            <input type="number" value={config.progressThreshold} onChange={e => setConfig({ ...config, progressThreshold: Number(e.target.value) })} className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2" />
          </div>
          <div>
            <label className="text-xs text-slate-500">GPS Mismatch (km)</label>
            <input type="number" step="0.1" value={config.gpsThreshold} onChange={e => setConfig({ ...config, gpsThreshold: Number(e.target.value) })} className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2" />
          </div>
          <div>
            <label className="text-xs text-slate-500">Expenditure vs Progress (%)</label>
            <input type="number" value={config.expenditureThreshold} onChange={e => setConfig({ ...config, expenditureThreshold: Number(e.target.value) })} className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2" />
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-4"><Mail className="w-4 h-4" /> Email Notifications</div>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-slate-500">High-risk alert recipient</label>
            <input value={config.emailRecipient} onChange={e => setConfig({ ...config, emailRecipient: e.target.value })} className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2" />
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" checked={config.enableEmail} onChange={e => setConfig({ ...config, enableEmail: e.target.checked })} id="emailEn" />
            <label htmlFor="emailEn" className="text-sm text-slate-600">Enable email notifications for HIGH/CRITICAL risk</label>
          </div>
          <button onClick={testEmail} className="text-sm bg-slate-100 hover:bg-slate-200 rounded-lg px-3 py-2">Send Test Email</button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-4"><MessageSquare className="w-4 h-4" /> SMS Notifications (Simulated)</div>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-slate-500">SMS recipient (prototype simulation)</label>
            <input value={config.smsRecipient} onChange={e => setConfig({ ...config, smsRecipient: e.target.value })} className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2" />
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" checked={config.enableSms} onChange={e => setConfig({ ...config, enableSms: e.target.checked })} id="smsEn" />
            <label htmlFor="smsEn" className="text-sm text-slate-600">Enable simulated SMS notifications</label>
          </div>
          <button onClick={testSms} className="text-sm bg-slate-100 hover:bg-slate-200 rounded-lg px-3 py-2">Simulate SMS</button>
        </div>
      </div>

      {testResult && (
        <div className={`rounded-lg p-3 text-sm ${testResult.error ? "bg-red-50 text-red-700 border border-red-200" : "bg-emerald-50 text-emerald-700 border border-emerald-200"}`}>
          {testResult.loading ? "Sending..." : testResult.error || testResult.ok}
        </div>
      )}

      <button onClick={save} className="flex items-center gap-2 bg-cyan-600 text-white text-sm rounded-lg px-4 py-2 hover:bg-cyan-700">
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Settings
      </button>

      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-xs text-amber-800">
        <strong>Prototype Notice:</strong> This is a demonstration system using fictional sample data. AI findings always state "Potential anomaly detected — human verification required." The AI assists; authorized officers make final decisions. SMTP credentials are stored in environment variables. Real SMS is not sent.
      </div>
    </div>
  );
}