import { Link } from "react-router-dom";
import ExamStatusTag from "../../common/examStatusTag/ExamStatusTag";
import { urgencyClass } from "../../../utils/examDates";
import SectionState, { CardSkeleton } from "./SectionState";

const daysLabel = (days) => (days === 0 ? "Today" : days === 1 ? "1 day left" : `${days} days left`);

const UpcomingDeadlines = ({
  deadlines,
  loading,
  error,
  onRetry,
  previewLimit = 5,
  viewAllTo = "/deadlines",
  hideHeader = false,
}) => {
  const shown = previewLimit != null ? deadlines.slice(0, previewLimit) : deadlines;

  return (
    <section aria-labelledby={hideHeader ? undefined : "deadlines-heading"} aria-label={hideHeader ? "Deadlines" : undefined}>
      {!hideHeader && (
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <h2 id="deadlines-heading" className="text-lg font-semibold text-ink">Upcoming deadlines</h2>
          {previewLimit != null && viewAllTo && (
            <Link to={viewAllTo} className="link text-sm">All deadlines</Link>
          )}
        </div>
      )}
      <div className="card overflow-hidden">
        <SectionState
          loading={loading}
          error={error}
          empty={!shown.length}
          emptyText="No upcoming deadlines. Follow exams to see their dates here."
          emptyAction={<Link to="/exams" className="link text-sm">Explore exams</Link>}
          onRetry={onRetry}
          inset
          skeleton={<CardSkeleton rows={4} className="h-14" />}
        >
          <ul>
            {shown.map(({ exam, days, kind }) => {
              const href = exam._id ? `/exam/${exam._id}` : "/exams";
              return (
                <li
                  key={exam._id || exam.shortTitle}
                  className="row-link relative grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_200px_120px] gap-x-4 gap-y-1 items-center px-4 py-3 border-t border-rule first:border-t-0"
                >
                  <div className="min-w-0">
                    <Link
                      to={href}
                      className="text-base font-medium text-ink after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
                    >
                      {exam.shortTitle || exam.examName}
                    </Link>
                    <p className="text-sm text-muted">{kind}</p>
                  </div>
                  <div className="hidden sm:block">
                    <ExamStatusTag exam={exam} />
                  </div>
                  <p className={`fig text-sm text-right ${urgencyClass(days)}`}>{daysLabel(days)}</p>
                </li>
              );
            })}
          </ul>
        </SectionState>
      </div>
    </section>
  );
};

export default UpcomingDeadlines;
