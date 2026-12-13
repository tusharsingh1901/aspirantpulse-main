import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ExamRow from "../../common/examRow/ExamRow";
import { getFollowedExams, resolveExam } from "../../../services/exams/examService";
import { readLocalFollows } from "../../../utils/localExam";
import { sortByNextDate } from "../../../utils/examDates";
import { normalizeExamId } from "../../../context/FollowsContext";
import { CardSkeleton } from "../dashboard/SectionState";

const Following = () => {
  const { t } = useTranslation();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchFollowed = async () => {
      try {
        setLoading(true);
        const remote = (await getFollowedExams().catch(() => [])) || [];
        const ids = [...new Set([...remote, ...readLocalFollows()].map(normalizeExamId).filter(Boolean))];
        if (!ids.length) {
          setExams([]);
          return;
        }
        const results = await Promise.allSettled(ids.map((id) => resolveExam(id)));
        setExams(results.filter((r) => r.status === "fulfilled").map((r) => r.value));
      } catch {
        setError(t("following.fetch_error"));
      } finally {
        setLoading(false);
      }
    };
    fetchFollowed();
  }, [t]);

  const sorted = sortByNextDate(exams.filter(Boolean)).map(({ exam }) => exam);

  return (
    <div className="dash-page space-y-6">
      <header className="pb-6 border-b border-rule flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-ink">{t("following.title")}</h1>
          <p className="text-base text-ink-2 mt-2 max-w-[60ch]">{t("following.subtitle")}</p>
        </div>
        {!loading && exams.length > 0 && (
          <p className="text-sm text-muted">
            <span className="fig text-ink">{exams.length}</span> followed, soonest date first
          </p>
        )}
      </header>

      {loading && (
        <div role="status" aria-live="polite">
          <span className="sr-only">Loading your exams</span>
          <CardSkeleton rows={4} className="h-16" />
        </div>
      )}
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}

      {!loading && sorted.length > 0 && (
        <ul className="card overflow-hidden">
          {sorted.map((exam) => (
            <ExamRow
              key={exam._id}
              exam={exam}
              onSavedChange={(saved) => {
                if (!saved) setExams((prev) => prev.filter((item) => item._id !== exam._id));
              }}
            />
          ))}
        </ul>
      )}

      {!loading && exams.length === 0 && !error && (
        <div className="card p-6 sm:p-8 max-w-[560px]">
          <h2 className="text-lg font-semibold text-ink">{t("following.empty_title")}</h2>
          <p className="text-base text-ink-2 mt-1">{t("following.empty_body")}</p>
          <Link to="/exams" className="btn btn--ink mt-5">{t("following.browse")}</Link>
        </div>
      )}
    </div>
  );
};

export default Following;
