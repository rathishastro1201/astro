import { useMemo } from 'react';
import { formatINR } from '@/lib/guardian';
import { getLocalBills } from '@/lib/localData';
import { computeProjectBillAnalysis } from '@/lib/billAnalysis';
import { AlertTriangle, BarChart3, FileText, TrendingUp, ShieldAlert } from 'lucide-react';

export default function BillAnalysisDashboard({ project, bills = [] }) {
  const resolvedBills = bills?.length ? bills : (project ? getLocalBills(project.project_code) : []);
  const analysis = useMemo(() => computeProjectBillAnalysis(project, resolvedBills), [project, resolvedBills]);

  return (
    <div className="space-y-5">
      <div className="bg-slate-900 text-white rounded-xl p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.2em] text-cyan-300">Project Bill Analysis</div>
            <div className="text-xl font-bold mt-2">{project?.project_code}</div>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-400">Risk Score</div>
            <div className="text-2xl font-bold text-cyan-300">{analysis.riskScore}/100</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard icon={FileText} label="Total Bills" value={analysis.totalBills} />
        <MetricCard icon={TrendingUp} label="Cumulative Expenditure" value={formatINR(analysis.totalExpenditure)} />
        <MetricCard icon={BarChart3} label="Average Bill Value" value={formatINR(analysis.averageBillValue)} />
        <MetricCard icon={ShieldAlert} label="Risk Level" value={analysis.riskLevel} highlight />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Progress vs Expenditure">
          <div className="space-y-2 text-sm">
            <Row label="Project progress" value={`${project?.physical_progress ?? 0}%`} />
            <Row label="Cumulative expenditure" value={`${analysis.expenditureRatio.toFixed(1)}% of sanctioned`} />
            <Row label="Sanctioned amount" value={formatINR(project?.sanctioned_amount || 0)} />
            <Row label="Duplicate patterns" value={`${analysis.duplicates}`} />
          </div>
        </Card>

        <Card title="Vendor Spend">
          <div className="space-y-2 text-sm">
            {Object.entries(analysis.vendorSpend || {}).length === 0 ? (
              <div className="text-slate-400 text-xs">No bill data available yet.</div>
            ) : Object.entries(analysis.vendorSpend).map(([vendor, amount]) => (
              <Row key={vendor} label={vendor} value={formatINR(amount)} />
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Material Summary">
          <div className="flex flex-wrap gap-2">
            {Object.entries(analysis.materialTotals || {}).length === 0 ? (
              <div className="text-slate-400 text-xs">No material totals yet.</div>
            ) : Object.entries(analysis.materialTotals).map(([material, total]) => (
              <span key={material} className="text-xs border border-slate-200 bg-white rounded-full px-2.5 py-1 text-slate-700">
                {material}: {Number(total).toLocaleString()}
              </span>
            ))}
          </div>
        </Card>

        <Card title="AI Findings">
          <div className="space-y-2 text-sm">
            {analysis.anomalies.length === 0 ? (
              <div className="text-slate-400 text-xs">No anomalies detected in the current verified bill set.</div>
            ) : analysis.anomalies.map((item, idx) => (
              <div key={idx} className="border border-amber-200 bg-amber-50 rounded-lg p-3">
                <div className="flex items-start gap-2 text-amber-800">
                  <AlertTriangle className="w-4 h-4 mt-0.5" />
                  <div>
                    <div className="font-medium">{item.category}</div>
                    <div className="text-xs mt-1">{item.reason}</div>
                    <div className="text-[10px] text-slate-600 mt-1">{item.evidence}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {analysis.question && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4 text-sm text-indigo-800">
          <div className="font-semibold mb-1">Dynamic Clarification Question</div>
          <div>{analysis.question}</div>
        </div>
      )}
    </div>
  );
}

function MetricCard({ icon: Icon, label, value, highlight = false }) {
  return (
    <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
      <div className="flex items-center justify-between">
        <div className="text-xs text-slate-500">{label}</div>
        <Icon className={`w-4 h-4 ${highlight ? 'text-cyan-600' : 'text-slate-400'}`} />
      </div>
      <div className={`mt-3 text-lg font-semibold ${highlight ? 'text-cyan-600' : 'text-slate-900'}`}>{value}</div>
    </div>
  );
}

function Card({ title, children }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <div className="text-sm font-semibold text-slate-700 mb-3">{title}</div>
      {children}
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-1.5 last:border-b-0 last:pb-0">
      <span className="text-slate-500">{label}</span>
      <span className="text-slate-800 font-medium text-right">{value}</span>
    </div>
  );
}
