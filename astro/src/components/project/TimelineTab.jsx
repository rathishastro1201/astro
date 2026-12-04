import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import Timeline from "@/components/Timeline";
import { getDemoUser } from "@/lib/demoAuth";
import { getLocalBills, getLocalPhotos, getLocalDashboard, getLocalQuestions, getLocalReviews } from "@/lib/localData";

export default function TimelineTab({ project }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const evs = [];
      if (getDemoUser()) {
        const bills = getLocalBills(project.project_code);
        const photos = getLocalPhotos(project.project_code);
        const dashboard = getLocalDashboard(getDemoUser());
        const findings = dashboard.findings.filter(finding => finding.project_id === project.project_code);
        const questions = getLocalQuestions([project.project_code]);
        const reviews = getLocalReviews(project.project_code);
        evs.push({ stage: "Project Created", date: project.created_date?.slice(0, 10), status: "completed", comments: project.name });
        if (project.sanctioned_amount) evs.push({ stage: "Administrative Approval & Technical Sanction", date: project.created_date?.slice(0, 10), status: "completed", comments: "Sanctioned " + project.sanctioned_amount });
        if (project.released_amount) evs.push({ stage: "Fund Release", date: project.created_date?.slice(0, 10), status: "completed", comments: "Released " + project.released_amount });
        evs.push({ stage: "Work Started", date: project.created_date?.slice(0, 10), status: "completed" });
        bills.forEach(bill => evs.push({ stage: "Bill Upload", date: bill.uploaded_at, user: "PE", status: bill.amount_mismatch ? "warning" : "completed", comments: `${bill.bill_number} · ${bill.validation_status}` }));
        photos.forEach(photo => evs.push({ stage: "Photo + GPS Verification", date: photo.captured_at, user: "PE", status: photo.gps_status === "VERIFIED" ? "completed" : "warning", comments: `${photo.gps_status || "Pending GPS"} · ${photo.image_quality_status || "Pending quality check"}` }));
        findings.forEach(finding => evs.push({ stage: "AI Amount Mismatch", date: new Date().toISOString(), status: "warning", comments: finding.reason }));
        questions.forEach(question => evs.push({ stage: "AI Question", date: question.generated_date, status: "current", comments: question.question }));
        reviews.forEach(review => evs.push({ stage: "IA Review", date: review.created_date, user: review.reviewer_name, status: review.decision === "escalate" ? "warning" : "completed", comments: review.decision.replace(/_/g, " ") + (review.comments ? " — " + review.comments : "") }));
        evs.sort((a, b) => (a.date || "").localeCompare(b.date || ""));
        setEvents(evs);
        setLoading(false);
        return;
      }
      const [bills, photos, findings, questions, responses, reviews, progress] = await Promise.all([
        base44.entities.Bill.filter({ project_id: project.project_code }),
        base44.entities.SitePhoto.filter({ project_id: project.project_code }),
        base44.entities.AIFinding.filter({ project_id: project.project_code }),
        base44.entities.ClarificationQuestion.filter({ project_id: project.project_code }),
        base44.entities.ManagerResponse.filter({ project_id: project.project_code }),
        base44.entities.IAReview.filter({ project_id: project.project_code }),
        base44.entities.ProgressUpdate.filter({ project_id: project.project_code }),
      ]);

      evs.push({ stage: "Project Created", date: project.created_date?.slice(0, 10), user: project.mp_name, status: "completed", comments: project.name });
      evs.push({ stage: "MP Recommendation", date: project.created_date?.slice(0, 10), user: project.mp_name, status: "completed" });
      if (project.sanctioned_amount) evs.push({ stage: "Administrative Approval & Technical Sanction", date: project.start_date, status: "completed", comments: "Sanctioned " + project.sanctioned_amount });
      if (project.released_amount) evs.push({ stage: "Fund Release", status: "completed", comments: "Released " + project.released_amount });
      if (["work_started", "in_progress", "under_review", "completed"].includes(project.status)) evs.push({ stage: "Work Started", date: project.start_date, status: "completed" });
      progress.forEach(p => evs.push({ stage: "Progress Update", date: new Date(p.created_date).toLocaleString(), user: "PE", status: p.anomaly_flag ? "warning" : "completed", comments: `Physical ${p.physical_progress}% · ${p.remarks || ""}` }));
      bills.forEach(b => evs.push({ stage: "Bill Upload", date: new Date(b.created_date).toLocaleString(), user: "PE", status: b.anomalies?.length ? "warning" : "completed", comments: `${b.bill_number} · ${b.validation_status}` }));
      if (findings.length) evs.push({ stage: "AI Verification & Findings", date: new Date(findings[0].created_date).toLocaleString(), status: findings[0].severity === "CRITICAL" || findings[0].severity === "HIGH" ? "warning" : "completed", comments: findings.length + " findings detected" });
      questions.forEach(q => evs.push({ stage: "AI Question", date: new Date(q.created_date).toLocaleString(), status: "current", comments: q.question }));
      responses.forEach(r => evs.push({ stage: "Project Manager Response", date: new Date(r.created_date).toLocaleString(), user: "PM", status: r.ai_evaluation === "high_risk" ? "warning" : "completed", comments: r.explanation }));
      if (responses.length) evs.push({ stage: "AI Re-evaluation", status: "completed", comments: responses[0].ai_evaluation });
      reviews.forEach(r => evs.push({ stage: "IA Review", date: new Date(r.created_date).toLocaleString(), user: r.reviewer_name, status: r.decision === "escalate" ? "warning" : "completed", comments: r.decision.replace(/_/g, " ") + (r.comments ? " — " + r.comments : "") }));
      if (project.status === "completed") { evs.push({ stage: "Final Completion", status: "completed" }); evs.push({ stage: "Final AI Audit & Report", status: "completed" }); }
      evs.sort((a, b) => (a.date || "").localeCompare(b.date || ""));
      setEvents(evs);
      setLoading(false);
    })();
  }, [project.project_code]);

  if (loading) return <div className="flex justify-center py-10"><div className="w-6 h-6 border-4 border-slate-200 border-t-cyan-600 rounded-full animate-spin" /></div>;
  return <Timeline events={events} />;
}