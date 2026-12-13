import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getFollowedExams, resolveExam } from "../../../services/exams/examService";
import { normalizeExamId } from "../../../context/FollowsContext";
import { readLocalFollows } from "../../../utils/localExam";
import { formatDate } from "../../../utils/localeFormat";
import { daysUntil, primaryAction } from "../../../utils/examAction";
import { urgencyClass } from "../../../utils/examDates";
import ExamStatusTag from "../../common/examStatusTag/ExamStatusTag";
import SectionState, { CardSkeleton } from "../dashboard/SectionState";

const APPLICATION_STATUSES = ["notification_out", "apply_open", "apply_closed"];

const ActionLink = ({ action, className }) => (
  action.external ? (
    <a href={action.href} target="_blank" rel="noopener noreferrer" className={className}>
      {action.label}
    </a>
  ) : (
    <Link to={action.href} className={className}>{action.label}</Link>
  )
);

const daysText = (days) => {
  if (days === null) return null;
  if (days < 0) return "Closed";
  if (days === 0) return "Closes today";
  return days === 1 ? "1 day left" : `${days} days left`;
};

const Applications = () => {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const remote = (await getFollowedExams().catch(() => [])) || [];
      const ids = [...new Set([...remote, ...readLocalFollows()].map(normalizeExamId).filter(Boolean))];
      if (!ids.length) {
        setExams([]);
        return;
      }
      const results = await Promise.allSettled(ids.map((id) => resolveExam(id)));
      const followed = results.filter((item) => item.status === "fulfilled" && item.value).map((item) => item.value);
      setExams(followed.filter((exam) => APPLICATION_STATUSES.includes(exam.status)));
    } catch {
      setError("Couldn't load your applications. Try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="dash-page max-w-[960px] space-y-6">
      <header className="pb-6 border-b border-rule">
        <h1 className="text-3xl font-semibold text-ink">My applications</h1>
        <p className="text-base text-ink-2 mt-2 max-w-[60ch]">
          Application windows for exams you follow. Always submit on the official site.
        </p>
      </header>

      <div className="card overflow-hidden">
        <SectionState
          loading={loading}
          error={error}
          empty={!exams.length}
          emptyText="No applications in progress. Follow an exam with an open or closing window to track it here."
          emptyAction={<Link to="/exams" className="btn btn--ink btn--sm">Browse exams</Link>}
          onRetry={load}
          inset
          skeleton={<CardSkeleton rows={3} className="h-16" />}
        >
          <ul>
            {exams.map((exam) => {
              const action = primaryAction(exam);
              const days = daysUntil(exam.dates?.applyEnd);
              return (
                <li
                  key={exam._id}
                  className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_180px_auto] gap-x-4 gap-y-2 items-center px-4 py-3 border-t border-rule first:border-t-0"
                >
                  <div className="min-w-0">
                    <Link to={`/exam/${exam._id}`} className="text-base font-medium text-ink hover:underline underline-offset-4">
                      {exam.shortTitle || exam.examName}
                    </Link>
                    <div className="mt-1"><ExamStatusTag exam={exam} /></div>
                  </div>
                  <div className="text-sm">
                    <p className="text-ink-2">Apply before</p>
                    <p className="fig text-muted">
                      {formatDate(exam.dates?.applyEnd) || "Not announced"}
                      {daysText(days) && <span className={`block ${urgencyClass(days)}`}>{daysText(days)}</span>}
                    </p>
                  </div>
                  <ActionLink action={action} className="btn btn--ink btn--sm justify-self-start sm:justify-self-end" />
                </li>
              );
            })}
          </ul>
        </SectionState>
      </div>
    </div>
  );
};

export default Applications;
