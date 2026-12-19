import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal } from "lucide-react";
import ExamSearch from "./ExamSearch";
import ExamRow from "../../common/examRow/ExamRow";
import { getFilteredExams, getAllExams } from "../../../services/exams/examService";
import Pagination from "../../common/pagination/Pagination";
import { resolveCategory } from "../../../utils/categoryMap";
import { FALLBACK_EXAMS } from "../home/landingCatalog";
import { CardSkeleton } from "../dashboard/SectionState";

const PAGE_SIZE = 18;

const hasActiveFilters = (filters) =>
  Object.values(filters).some((v) => v && v.trim?.() !== "");

const Exams = () => {
  const [searchParams] = useSearchParams();
  const initialFilters = useMemo(() => {
    const cat = searchParams.get("cat");
    const board = searchParams.get("board");
    const next = {};
    if (cat) next.category = resolveCategory(cat);
    if (board) next.board = board;
    return next;
  }, [searchParams]);

  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalExams, setTotalExams] = useState(0);
  const [filters, setFilters] = useState(initialFilters);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    setFilters(initialFilters);
    setCurrentPage(1);
  }, [initialFilters]);

  const fetchExams = useCallback(async (page) => {
    try {
      setLoading(true);
      setError(null);
      const activeFilters = { ...filters };
      if (searchQuery) activeFilters.search = searchQuery;
      const data = hasActiveFilters(activeFilters)
        ? await getFilteredExams(activeFilters, page, PAGE_SIZE)
        : await getAllExams(page, PAGE_SIZE);
      setExams(data.exams ?? []);
      setTotalPages(data.totalPages ?? 1);
      setCurrentPage(data.currentPage ?? page);
      setTotalExams(data.totalExams ?? 0);
    } catch {
      setExams([]);
      setTotalExams(0);
      setTotalPages(1);
      setError("Unable to load exams right now. Please try again in a moment.");
    } finally {
      setLoading(false);
    }
  }, [filters, searchQuery]);

  useEffect(() => {
    fetchExams(currentPage);
  }, [currentPage, fetchExams]);

  return (
    <div className="dash-page">
      <header className="pb-6 mb-6 border-b border-rule">
        <h1 className="text-3xl">Explore exams</h1>
        <p className="text-base text-ink-2 mt-2">
          {totalExams > 0 ? (
            <>
              <span className="fig">{totalExams}</span> exams in the calendar. Follow one to get its dates and updates.
            </>
          ) : (
            "Find exams that match your profile."
          )}
        </p>
      </header>

      <div className="grid lg:grid-cols-[232px_minmax(0,1fr)] gap-x-8 gap-y-4 items-start">
        <aside
          id="exam-filters"
          className={`${showFilters ? "block" : "hidden"} lg:block lg:sticky lg:top-[calc(var(--topbar-height)+var(--space-lg))]`}
          aria-label="Filters"
        >
          <h2 className="text-base mb-3">Filters</h2>
          <ExamSearch onSearch={(next) => { setFilters(next); setCurrentPage(1); }} initialFilters={initialFilters} />
        </aside>

        <div className="min-w-0">
          <div className="flex gap-2 mb-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setCurrentPage(1);
                fetchExams(1);
              }}
              className="relative flex-1"
              role="search"
            >
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" aria-hidden />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Exam name or board, e.g. SSC CGL"
                aria-label="Search exams by name or board"
                name="q"
                className="field pl-9"
              />
            </form>
            <button
              type="button"
              onClick={() => setShowFilters((open) => !open)}
              aria-expanded={showFilters}
              aria-controls="exam-filters"
              className="btn btn--quiet lg:hidden"
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden />
              Filters
            </button>
          </div>

          {error && <p className="text-sm text-danger py-4" role="alert">{error}</p>}

          <div className="bg-cotton border border-rule rounded-card overflow-hidden">
            {loading ? (
              <div className="p-4" role="status" aria-live="polite">
                <span className="sr-only">Loading exams</span>
                <CardSkeleton rows={6} className="h-12" />
              </div>
            ) : exams.length === 0 ? (
              <div className="px-4 py-8">
                <p className="text-base text-ink">No exams match these filters.</p>
                <p className="text-sm text-muted mt-1">Clear a filter or search a different board.</p>
              </div>
            ) : (
              <ul aria-label="Exams">
                {exams.map((exam) => (
                  <ExamRow key={exam._id} exam={exam} />
                ))}
              </ul>
            )}
          </div>

          {totalPages > 1 && (
            <div className="mt-4">
              <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Exams;
