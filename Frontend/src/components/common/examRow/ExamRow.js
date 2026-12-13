import { Link } from "react-router-dom";
import FollowToggle from "../followToggle/FollowToggle";
import ExamStatusTag from "../examStatusTag/ExamStatusTag";
import { formatDate } from "../../../utils/localeFormat";
import { nextMilestone } from "../../../utils/examDates";

const BOARD_LABEL = { StatePSC: "State PSC" };

const ExamRow = ({ exam, onSavedChange }) => {
  const href = exam._id ? `/exam/${exam._id}` : "/exams";
  const next = nextMilestone(exam);
  const meta = [BOARD_LABEL[exam.board] || exam.board, exam.level, exam.educationRequired].filter(Boolean).join(", ");
  const hasMatchScore = typeof exam.matchScore === "number" && exam.matchScore > 0;

  return (
    <li className="row-link relative grid grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_200px_236px] gap-x-4 gap-y-2 items-center px-4 py-3 border-t border-rule first:border-t-0">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={href}
            className="text-base font-medium text-ink leading-snug after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          >
            {exam.examName || exam.shortTitle}
          </Link>
          {hasMatchScore && (
            <span
              className="fig text-xs font-medium px-2 py-0.5 rounded-pill border shrink-0"
              style={{
                color: "var(--color-accent)",
                backgroundColor: "color-mix(in oklch, var(--color-accent) 10%, transparent)",
                borderColor: "color-mix(in oklch, var(--color-accent) 28%, transparent)",
              }}
            >
              {Math.round(exam.matchScore)}% match
            </span>
          )}
        </div>
        {meta && <p className="text-sm text-muted">{meta}</p>}
      </div>

      <div className="text-sm min-w-0">
        {next.state === "none" ? (
          <p className="text-muted">No dates yet</p>
        ) : (
          <>
            <p className="text-ink-2">
              {next.label}
              {next.state === "past" && <span className="text-muted">, passed</span>}
            </p>
            <p className="fig text-muted">{formatDate(next.value)}</p>
          </>
        )}
      </div>

      <div className="flex items-center md:justify-end gap-2 relative z-[var(--z-base)]">
        <ExamStatusTag exam={exam} />
        <FollowToggle examId={exam._id} onSavedChange={onSavedChange} />
      </div>
    </li>
  );
};

export default ExamRow;
