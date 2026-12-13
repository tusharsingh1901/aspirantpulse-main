import { Link } from "react-router-dom";
import ExamStatusTag from "../../../common/examStatusTag/ExamStatusTag";
import { formatDate } from "../../../../utils/localeFormat";
import SectionState, { CardSkeleton } from "../SectionState";

const RecommendedRow = ({ exam }) => {
  const href = exam._id ? `/exam/${exam._id}` : "/exams";
  const levelTag = exam.level === "State" ? "State govt" : "Central govt";

  return (
    <tr className="row-link relative border-t border-rule first:border-t-0">
      <th scope="row" className="py-3 pl-4 pr-3 text-left font-normal">
        <Link
          to={href}
          className="text-base font-medium text-ink after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
        >
          {exam.shortTitle || exam.examName}
        </Link>
        <p className="text-sm text-muted">{exam.board || "Exam"}, {levelTag}</p>
      </th>
      <td className="py-3 px-3 text-sm text-ink-2 hidden md:table-cell">{exam.educationRequired || "Not stated"}</td>
      <td className="py-3 px-3 hidden sm:table-cell"><ExamStatusTag exam={exam} /></td>
      <td className="py-3 pl-3 pr-4 text-right">
        <span className="fig text-sm text-ink">{formatDate(exam.dates?.applyEnd) || "Not announced"}</span>
      </td>
    </tr>
  );
};

const DashboardRecommendedRow = ({ exams, loading, error, onRetry }) => (
  <section aria-labelledby="home-recommended-heading">
    <div className="flex items-end justify-between gap-4 mb-3">
      <h2 id="home-recommended-heading" className="text-xl">
        Open right now
      </h2>
      <Link to="/exams?status=apply_open" className="link text-sm shrink-0">
        All open exams
      </Link>
    </div>
    <div className="bg-cotton border border-rule rounded-card overflow-hidden">
      <SectionState
        loading={loading}
        error={error}
        empty={!exams.length}
        emptyText="No applications are open right now for this stream."
        emptyAction={<Link to="/exams" className="link text-sm">Explore all exams</Link>}
        onRetry={onRetry}
        inset
        skeleton={<CardSkeleton rows={3} className="h-12" />}
      >
        <table className="w-full">
          <thead className="sr-only md:not-sr-only">
            <tr className="text-left text-sm text-muted">
              <th scope="col" className="font-normal py-2 pl-4 pr-3">Exam</th>
              <th scope="col" className="font-normal py-2 px-3 hidden md:table-cell">Education</th>
              <th scope="col" className="font-normal py-2 px-3 hidden sm:table-cell">Status</th>
              <th scope="col" className="font-normal py-2 pl-3 pr-4 text-right">Apply before</th>
            </tr>
          </thead>
          <tbody className="border-t border-rule">
            {exams.slice(0, 4).map((exam) => (
              <RecommendedRow key={exam._id || exam.shortTitle} exam={exam} />
            ))}
          </tbody>
        </table>
      </SectionState>
    </div>
  </section>
);

export default DashboardRecommendedRow;
