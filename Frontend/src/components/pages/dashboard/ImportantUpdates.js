import { Link } from "react-router-dom";
import { UPDATE_TYPE_LABELS } from "../../../utils/examConstants";
import { formatDate } from "../../../utils/localeFormat";
import SectionState, { CardSkeleton } from "./SectionState";

const updateLabel = (type) => {
  if (type === "date_change") return { label: "Date change", className: "tag tag--urgent" };
  if (type === "result") return { label: "Result", className: "tag" };
  if (type === "admit_card") return { label: "Admit card", className: "tag" };
  return { label: UPDATE_TYPE_LABELS[type] || "Update", className: "tag" };
};

const examHref = (item) => {
  const exam = item.examId;
  if (exam && typeof exam === "object" && exam._id) return `/exam/${exam._id}`;
  if (typeof exam === "string") return `/exam/${exam}`;
  return "/alerts";
};

const ImportantUpdates = ({
  updates,
  loading,
  error,
  onRetry,
  previewLimit = 4,
  viewAllTo = "/important-updates",
  hideHeader = false,
}) => {
  const shown = previewLimit != null ? updates.slice(0, previewLimit) : updates;

  return (
    <section aria-labelledby={hideHeader ? undefined : "updates-heading"} aria-label={hideHeader ? "Updates" : undefined}>
      {!hideHeader && (
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <h2 id="updates-heading" className="text-lg font-semibold text-ink">Important updates</h2>
          {previewLimit != null && viewAllTo && (
            <Link to={viewAllTo} className="link text-sm">All updates</Link>
          )}
        </div>
      )}
      <div className="card overflow-hidden">
        <SectionState
          loading={loading}
          error={error}
          empty={!shown.length}
          emptyText="No updates yet. Notices from the exams you follow appear here."
          onRetry={onRetry}
          inset
          skeleton={<CardSkeleton rows={3} className="h-20" />}
        >
          <ul>
            {shown.map((item) => {
              const tone = updateLabel(item.type);
              const date = formatDate(item.createdAt);
              return (
                <li key={item._id || item.title} className="px-4 py-4 border-t border-rule first:border-t-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className={tone.className}>{tone.label}</span>
                    {date && <time className="fig text-sm text-muted" dateTime={item.createdAt}>{date}</time>}
                  </div>
                  <p className="text-base font-medium text-ink mt-2">{item.title}</p>
                  {item.body && <p className="text-sm text-ink-2 mt-1 max-w-[68ch]">{item.body}</p>}
                  <Link to={examHref(item)} className="link text-sm inline-block mt-2">
                    View details
                  </Link>
                </li>
              );
            })}
          </ul>
        </SectionState>
      </div>
    </section>
  );
};

export default ImportantUpdates;
