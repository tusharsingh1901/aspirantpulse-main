import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getDashboardCatalog } from "../../../services/dashboard/dashboardService";
import { primaryAction } from "../../../utils/examAction";
import { formatDate } from "../../../utils/localeFormat";
import SectionState, { CardSkeleton } from "../dashboard/SectionState";

const ActionLink = ({ action, className }) => (
  action.external ? (
    <a href={action.href} target="_blank" rel="noopener noreferrer" className={className}>
      {action.label}
    </a>
  ) : (
    <Link to={action.href} className={className}>{action.label}</Link>
  )
);

const COPY = {
  results: {
    title: "Results",
    subtitle: "Latest published results from the exam calendar.",
    empty: "No results have been published yet.",
    error: "Couldn't load results. Try again.",
    status: (exam) => (exam.status === "result_out" ? "Result declared" : "Update"),
    date: (exam) => exam.dates?.resultDate || exam.dates?.examDate,
    match: (exam) => exam.status === "result_out",
  },
  admit_cards: {
    title: "Admit cards",
    subtitle: "Hall tickets that are available now. Always download from the official site.",
    empty: "No admit cards have been released yet.",
    error: "Couldn't load admit cards. Try again.",
    status: () => "Admit card available",
    date: (exam) => exam.dates?.admitCardDate || exam.dates?.examDate,
    match: (exam) => exam.status === "admit_card",
  },
};

const Results = ({ kind = "results" }) => {
  const copy = COPY[kind] || COPY.results;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { exams } = await getDashboardCatalog();
      setItems((exams || []).filter(copy.match));
    } catch {
      setError(copy.error);
    } finally {
      setLoading(false);
    }
  }, [copy]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="dash-page max-w-[880px] space-y-6">
      <header className="pb-6 border-b border-rule">
        <h1 className="text-3xl font-semibold text-ink">{copy.title}</h1>
        <p className="text-base text-ink-2 mt-2 max-w-[60ch]">{copy.subtitle}</p>
      </header>

      <div className="card overflow-hidden">
        <SectionState
          loading={loading}
          error={error}
          empty={!items.length}
          emptyText={copy.empty}
          emptyAction={<Link to="/exams" className="link text-sm">Follow an exam to get notified</Link>}
          onRetry={load}
          inset
          skeleton={<CardSkeleton rows={4} className="h-14" />}
        >
          <ul>
            {items.map((exam) => {
              const action = primaryAction(exam);
              const date = copy.date(exam);
              return (
                <li
                  key={exam._id || exam.shortTitle}
                  className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_160px_auto] gap-x-4 gap-y-1 items-center px-4 py-3 border-t border-rule first:border-t-0"
                >
                  <div className="min-w-0">
                    {exam._id ? (
                      <Link to={`/exam/${exam._id}`} className="text-base font-medium text-ink hover:underline underline-offset-4">
                        {exam.shortTitle || exam.examName}
                      </Link>
                    ) : (
                      <p className="text-base font-medium text-ink">{exam.shortTitle || exam.examName}</p>
                    )}
                    <p className="text-sm text-muted">{copy.status(exam)}</p>
                  </div>
                  <p className="fig text-sm text-muted hidden sm:block">{date ? formatDate(date) : "Date not given"}</p>
                  <ActionLink action={action} className="btn btn--ink btn--sm" />
                </li>
              );
            })}
          </ul>
        </SectionState>
      </div>
    </div>
  );
};

export default Results;
