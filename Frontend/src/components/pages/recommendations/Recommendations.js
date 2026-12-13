import { useState, useEffect, useCallback, useRef, useContext } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { UserContext } from "../../../context/UserContext";
import ExamRow from "../../common/examRow/ExamRow";
import Pagination from "../../common/pagination/Pagination";
import { getPersonalizedRecommendations } from "../../../services/recommendations/recommendationService";
import { readAssistantResults, clearAssistantResults } from "../../../utils/assistantProfile";
import { Button } from "../../ui";
import { CardSkeleton } from "../dashboard/SectionState";

const PAGE_SIZE = 16;

const getMissingProfileFields = (user) => {
  if (!user) return ["education", "state", "exam streams"];
  const missing = [];
  if (!user.education) missing.push("education");
  if (!user.state) missing.push("state");
  if (!Array.isArray(user.interests) || user.interests.length === 0) missing.push("exam streams");
  return missing;
};

const Recommendations = () => {
  const { user } = useContext(UserContext);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalExams, setTotalExams] = useState(0);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();
  const usedAssistantCache = useRef(false);

  const missingFields = getMissingProfileFields(user);
  const isProfileIncomplete = missingFields.length > 0;

  const applyRecommendationData = useCallback((data) => {
    const exams = data.exams || data.schemes || [];
    setRecommendations(exams);
    setTotalPages(data.totalPages || 1);
    setCurrentPage(data.currentPage || 1);
    setTotalExams(data.totalExams || data.totalSchemes || exams.length);
  }, []);

  const fetchRecommendations = useCallback(async (page) => {
    try {
      setLoading(true);
      setError(null);
      const data = await getPersonalizedRecommendations(page, PAGE_SIZE);
      applyRecommendationData(data);
    } catch {
      setError("Failed to fetch recommendations. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [applyRecommendationData]);

  useEffect(() => {
    const fromAssistant = location.state?.fromAssistant;
    const cached = readAssistantResults();
    const cachedExams = cached?.exams || cached?.schemes;

    if (fromAssistant && cachedExams?.length && !usedAssistantCache.current) {
      usedAssistantCache.current = true;
      applyRecommendationData(cached);
      setLoading(false);
      return;
    }

    fetchRecommendations(currentPage);
  }, [currentPage, fetchRecommendations, location.state, applyRecommendationData]);

  const handlePageChange = (page) => {
    if (usedAssistantCache.current && page !== 1) {
      usedAssistantCache.current = false;
      clearAssistantResults();
    }
    setCurrentPage(page);
  };

  return (
    <div className="dash-page space-y-6">
      <header className="pb-6 border-b border-rule flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-ink">Eligible exams</h1>
          <p className="text-base text-ink-2 mt-2 max-w-[60ch]">
            Exams matched to your qualification, state and target streams with a compatibility score.
          </p>
        </div>
        {!loading && !error && totalExams > 0 && (
          <p className="text-sm text-muted">
            <span className="fig text-ink">{totalExams}</span> {totalExams === 1 ? "match" : "matches"}
          </p>
        )}
      </header>

      {isProfileIncomplete && (
        <section
          aria-label="Complete your eligibility profile"
          className="card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4"
          style={{ borderLeftColor: "var(--color-accent)" }}
        >
          <div className="max-w-[56ch]">
            <h2 className="text-base font-semibold text-ink">Complete your profile to see your % match</h2>
            <p className="text-sm text-ink-2 mt-1">
              Add your {missingFields.join(", ")} so we can calculate how compatible each government exam is with your qualification.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Button type="button" size="sm" onClick={() => navigate("/assistant")}>
              Quick eligibility check
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => navigate("/profile")}>
              Complete profile
            </Button>
          </div>
        </section>
      )}

      {loading && (
        <div role="status" aria-live="polite">
          <span className="sr-only">Finding your matches</span>
          <CardSkeleton rows={5} className="h-16" />
        </div>
      )}
      {error && (
        <div className="flex flex-wrap items-center gap-3" role="alert">
          <p className="text-sm text-danger">{error}</p>
          <Button variant="outline" size="sm" type="button" onClick={() => fetchRecommendations(currentPage)}>
            Try again
          </Button>
        </div>
      )}

      {!loading && !error && recommendations.length > 0 && (
        <>
          <ul className="card overflow-hidden">
            {recommendations.map((exam) => (
              <ExamRow key={exam._id} exam={exam} />
            ))}
          </ul>
          {totalPages > 1 && (
            <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={handlePageChange} />
          )}
        </>
      )}

      {!loading && !error && recommendations.length === 0 && (
        <div className="card p-6 sm:p-8 max-w-[560px]">
          <h2 className="text-lg font-semibold text-ink">
            {isProfileIncomplete ? "Add your qualification to unlock matches" : "No strong matches found"}
          </h2>
          <p className="text-base text-ink-2 mt-1">
            {isProfileIncomplete
              ? "Tell us your education, state and target streams — takes less than 30 seconds."
              : "Update your exam streams in the assistant or profile, then try again."}
          </p>
          <div className="flex flex-wrap gap-3 mt-5">
            <Button type="button" onClick={() => navigate("/assistant")}>Use exam assistant</Button>
            <Button type="button" variant="outline" onClick={() => navigate("/profile")}>Update profile</Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Recommendations;
