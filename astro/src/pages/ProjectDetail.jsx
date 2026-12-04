import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { RiskBadge, StatusBadge } from "@/components/Badges";
import ProjectFlow from "@/components/ProjectFlow";
import { formatINR, financialUtilization, statusLabel, logAudit, filterProjectsForUser } from "@/lib/guardian";
import { getDemoUser } from "@/lib/demoAuth";
import { getLocalBills, getLocalProject, getLocalProjects } from "@/lib/localData";
import OverviewTab from "@/components/project/OverviewTab";
import BillsTab from "@/components/project/BillsTab";
import BillAnalysisDashboard from "@/components/project/BillAnalysisDashboard";
import EvidenceTab from "@/components/project/EvidenceTab";
import AIAnalysisTab from "@/components/project/AIAnalysisTab";
import QuestionsTab from "@/components/project/QuestionsTab";
import ReviewsTab from "@/components/project/ReviewsTab";
import GpsTab from "@/components/project/GpsTab";
import ProjectBlueprint from "@/components/project/ProjectBlueprint";
import TimelineTab from "@/components/project/TimelineTab";
import ReportTab from "@/components/project/ReportTab";
import { ArrowLeft } from "lucide-react";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "blueprint", label: "Blueprint" },
  { key: "bills", label: "Bills & OCR" },
  { key: "bill-analysis", label: "Bill Analysis" },
  { key: "evidence", label: "Site Evidence" },
  { key: "gps", label: "GPS" },
  { key: "ai", label: "AI Analysis" },
  { key: "questions", label: "AI Questions" },
  { key: "reviews", label: "IA Review" },
  { key: "timeline", label: "Timeline" },
  { key: "report", label: "Final Report" },
];

export default function ProjectDetail() {
  const { projectCode } = useParams();
  const [project, setProject] = useState(null);
  const [bills, setBills] = useState([]);
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(true);

  async function reload() {
    const localProject = getLocalProject(projectCode);
    const localBills = localProject ? getLocalBills(projectCode) : [];

    if (getDemoUser()) {
      const demoUser = getDemoUser();
      const nextProject = filterProjectsForUser(getLocalProjects(), demoUser).find(item => item.project_code === projectCode) || localProject;
      setProject(nextProject);
      setBills(nextProject ? getLocalBills(projectCode) : []);
      return;
    }

    try {
      const list = await base44.entities.Project.filter({ project_code: projectCode });
      const nextProject = list?.[0] || localProject;
      setProject(nextProject);
      if (nextProject) {
        try {
          const nextBills = await base44.entities.Bill.filter({ project_id: nextProject.project_code });
          setBills(nextBills || localBills);
        } catch {
          setBills(localBills);
        }
      } else {
        setBills(localBills);
      }
    } catch {
      setProject(localProject);
      setBills(localBills);
    }
  }

  useEffect(() => {
    (async () => {
      if (getDemoUser()) {
        setUser(getDemoUser());
        await reload();
        setLoading(false);
        return;
      }
      const u = await base44.auth.me();
      setUser(u);
      await reload();
      setLoading(false);
    })();
  }, [projectCode]);

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-slate-200 border-t-cyan-600 rounded-full animate-spin" /></div>;
  if (!project) return <div className="py-20 text-center text-slate-500">Project not found. <Link to="/projects" className="text-cyan-600">Back to projects</Link></div>;

  const util = financialUtilization(project.spent_amount, project.sanctioned_amount);

  return (
    <div className="space-y-5">
      <Link to="/projects" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft className="w-4 h-4" /> Back to projects
      </Link>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500 font-mono">{project.project_code}</div>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">{project.name}</h1>
            <div className="text-sm text-slate-500 mt-1">{project.district} · {project.constituency} · {project.category}</div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={project.status} label={statusLabel(project.status)} />
            <RiskBadge level={project.risk_level} score={project.risk_score} />
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5 pt-5 border-t border-slate-100">
          <div><div className="text-xs text-slate-500">Progress</div><div className="text-lg font-semibold text-slate-900">{project.physical_progress}%</div></div>
          <div><div className="text-xs text-slate-500">Expenditure</div><div className="text-lg font-semibold text-slate-900">{formatINR(project.spent_amount)}</div></div>
          <div><div className="text-xs text-slate-500">Sanctioned</div><div className="text-lg font-semibold text-slate-900">{formatINR(project.sanctioned_amount)}</div></div>
          <div><div className="text-xs text-slate-500">Utilization</div><div className="text-lg font-semibold text-slate-900">{util.toFixed(1)}%</div></div>
        </div>

        {project.physical_progress < util - 20 && (
          <div className="mt-4 bg-orange-50 border border-orange-200 rounded-lg p-3 text-sm text-orange-800">
            <strong>AI Finding:</strong> Potential anomaly detected. Expenditure appears high for current progress.
          </div>
        )}
      </div>

      <ProjectFlow project={project} />

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="flex overflow-x-auto border-b border-slate-200">
          {TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${tab === t.key ? "border-cyan-500 text-cyan-600" : "border-transparent text-slate-500 hover:text-slate-700"}`}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="p-5">
          {tab === "overview" && <OverviewTab project={project} user={user} />}
          {tab === "blueprint" && <ProjectBlueprint project={project} />}
          {tab === "bills" && <BillsTab project={project} user={user} onReload={reload} />}
          {tab === "bill-analysis" && <BillAnalysisDashboard project={project} bills={bills} />}
          {tab === "evidence" && <EvidenceTab project={project} user={user} onReload={reload} />}
          {tab === "gps" && <GpsTab project={project} />}
          {tab === "ai" && <AIAnalysisTab project={project} user={user} onReload={reload} />}
          {tab === "questions" && <QuestionsTab project={project} user={user} onReload={reload} />}
          {tab === "reviews" && <ReviewsTab project={project} user={user} onReload={reload} />}
          {tab === "timeline" && <TimelineTab project={project} />}
          {tab === "report" && <ReportTab project={project} />}
        </div>
      </div>
    </div>
  );
}