import { Link } from "react-router-dom";
import FollowToggle from "../../common/followToggle/FollowToggle";
import { primaryAction } from "../../../utils/examAction";
import SectionState, { CardSkeleton } from "./SectionState";

const ActionLink = ({ action, className }) => (
  action.external ? (
    <a href={action.href} target="_blank" rel="noopener noreferrer" className={className}>
      {action.label}
    </a>
  ) : (
    <Link to={action.href} className={className}>{action.label}</Link>
  )
);

const AdmitCardResults = ({
  exams,
  loading,
  error,
  onRetry,
  previewLimit = 4,
  viewAllTo = "/admit-cards-and-results",
  hideHeader = false,
}) => {
  const shown = previewLimit != null ? exams.slice(0, previewLimit) : exams;

  return (
    <section
      aria-labelledby={hideHeader ? undefined : "admit-results-heading"}
      aria-label={hideHeader ? "Admit cards and results" : undefined}
    >
      {!hideHeader && (
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <h2 id="admit-results-heading" className="text-lg font-semibold text-ink">Admit cards & results</h2>
          {previewLimit != null && viewAllTo && (
            <Link to={viewAllTo} className="link text-sm">View all</Link>
          )}
        </div>
      )}
      <div className="card overflow-hidden">
        <SectionState
          loading={loading}
          error={error}
          empty={!shown.length}
          emptyText="No admit cards or results right now."
          onRetry={onRetry}
          inset
          skeleton={<CardSkeleton rows={3} className="h-14" />}
        >
          <ul>
            {shown.map((exam) => {
              const pending = exam.pendingAdmit;
              const action = pending
                ? { label: "View exam", href: exam._id ? `/exam/${exam._id}` : "/exams", external: false }
                : primaryAction(exam);
              const statusLabel = pending
                ? "Admit card not released"
                : exam.status === "result_out"
                  ? "Result declared"
                  : "Admit card available";
              return (
                <li
                  key={exam._id || exam.shortTitle}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-t border-rule first:border-t-0"
                >
                  <div className="min-w-0">
                    <p className="text-base font-medium text-ink">{exam.shortTitle || exam.examName}</p>
                    <p className="text-sm text-muted">{statusLabel}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {pending && exam._id && <FollowToggle examId={exam._id} />}
                    <ActionLink action={action} className={`btn btn--sm ${pending ? "btn--quiet" : "btn--ink"}`} />
                  </div>
                </li>
              );
            })}
          </ul>
        </SectionState>
      </div>
    </section>
  );
};

export default AdmitCardResults;
