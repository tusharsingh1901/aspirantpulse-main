import { Link } from "react-router-dom";
import FollowToggle from "../../../common/followToggle/FollowToggle";
import ExamStatusTag from "../../../common/examStatusTag/ExamStatusTag";
import { formatDate } from "../../../../utils/localeFormat";
import { sortByNextDate } from "../../../../utils/examDates";
import SectionState, { CardSkeleton } from "../SectionState";

const LedgerRow = ({ exam, next }) => {
  const href = exam._id ? `/exam/${exam._id}` : "/exams";
  const title = exam.shortTitle || exam.examName;
  const fullName = exam.examName && exam.examName !== title ? exam.examName : null;

  return (
    <li className="row-link relative grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_176px_248px] gap-x-4 gap-y-2 items-center px-4 py-3 border-t border-rule first:border-t-0">
      <div className="min-w-0">
        <Link
          to={href}
          className="text-base font-medium text-ink leading-snug after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
        >
          {title}
        </Link>
        {fullName && <p className="text-sm text-muted truncate">{fullName}</p>}
      </div>

      <div className="min-w-0 text-sm">
        {next.state === "none" ? (
          <p className="text-muted">Dates follow the notification</p>
        ) : (
          <>
            <p className="text-ink-2">{next.label}</p>
            <p className="fig text-muted">{formatDate(next.value)}</p>
          </>
        )}
      </div>

      <div className="flex items-center md:justify-end gap-2 relative z-[var(--z-base)]">
        <ExamStatusTag exam={exam} />
        <FollowToggle examId={exam._id} />
      </div>
    </li>
  );
};

const DatesLedger = ({ exams, loading, error, onRetry }) => {
  const rows = sortByNextDate(exams).slice(0, 8);

  return (
    <section aria-labelledby="home-dates-heading">
      <div className="flex items-end justify-between gap-4 mb-3">
        <h2 id="home-dates-heading" className="text-xl">
          Dates to watch
        </h2>
        <div className="flex items-center gap-4 text-sm shrink-0">
          <Link to="/deadlines" className="link">All deadlines</Link>
          <Link to="/calendar" className="link hidden sm:inline">Calendar view</Link>
        </div>
      </div>
      <div className="bg-cotton border border-rule rounded-card overflow-hidden">
        <SectionState
          loading={loading}
          error={error}
          empty={!rows.length}
          emptyText="No exams in the calendar yet."
          emptyAction={<Link to="/exams" className="link text-sm">Explore exams</Link>}
          onRetry={onRetry}
          inset
          skeleton={<CardSkeleton rows={5} className="h-12" />}
        >
          <ol aria-label="Exams by next date">
            {rows.map(({ exam, next }) => (
              <LedgerRow key={exam._id || exam.shortTitle} exam={exam} next={next} />
            ))}
          </ol>
        </SectionState>
      </div>
    </section>
  );
};

export default DatesLedger;
