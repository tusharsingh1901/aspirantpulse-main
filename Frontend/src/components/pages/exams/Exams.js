import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal, X } from "lucide-react";
import ExamSearch from "./ExamSearch";
import ExamRow from "../../common/examRow/ExamRow";
import { getFilteredExams, getAllExams } from "../../../services/exams/examService";
import Pagination from "../../common/pagination/Pagination";
import { resolveCategory } from "../../../utils/categoryMap";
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
  const filterButtonRef = useRef(null);
  const filterPanelRef = useRef(null);

  const activeFilterCount = Object.values(filters).filter((value) => value && String(value).trim() !== "").length;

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

  useEffect(() => {
    if (!showFilters) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => {
      if (event.key === "Escape") {
        setShowFilters(false);
        filterButtonRef.current?.focus();
        return;
      }
      if (event.key !== "Tab") return;
      const panel = filterPanelRef.current;
      if (!panel) return;
      const focusable = [...panel.querySelectorAll("button, [href], input, select, textarea")].filter(
        (el) => !el.disabled && el.getAttribute("aria-hidden") !== "true"
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const first = filterPanelRef.current?.querySelector("button, [href], input");
    first?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [showFilters]);

  const closeFilters = () => {
    setShowFilters(false);
    filterButtonRef.current?.focus();
  };

  return (
    <div className="dash-page">
      <header className="pb-6 mb-6">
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

      <div className="relative flex gap-2 mb-4">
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
          ref={filterButtonRef}
          type="button"
          onClick={() => setShowFilters((open) => !open)}
          aria-expanded={showFilters}
          aria-controls="exam-filters"
          aria-haspopup="dialog"
          aria-label={activeFilterCount ? `Filters, ${activeFilterCount} on` : "Filters"}
          className={`icon-btn relative border ${showFilters || activeFilterCount ? "border-accent text-accent bg-paper" : "border-rule bg-cotton"}`}
        >
          <SlidersHorizontal className="w-4 h-4" aria-hidden />
          {activeFilterCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-pill bg-accent text-cotton text-[10px] font-medium leading-[18px] text-center">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {showFilters && (
        <div className="fixed inset-0 z-[var(--z-modal)]">
          <button
            type="button"
            className="absolute inset-0 bg-board/25"
            aria-label="Close filters"
            onClick={closeFilters}
          />
          <div
            ref={filterPanelRef}
            id="exam-filters"
            role="dialog"
            aria-modal="true"
            aria-labelledby="exam-filters-heading"
            className="filter-sheet absolute inset-x-3 bottom-[calc(var(--mobile-nav-height)+var(--footer-height)+12px)] sm:inset-x-auto sm:right-8 sm:bottom-auto sm:top-[calc(var(--topbar-height)+96px)] sm:w-[min(92vw,420px)] card max-h-[min(70vh,560px)] overflow-hidden flex flex-col"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-rule">
              <h2 id="exam-filters-heading" className="text-base">Filters</h2>
              <button type="button" className="icon-btn" onClick={closeFilters} aria-label="Close filters">
                <X className="w-4 h-4" aria-hidden />
              </button>
            </div>
            <div className="overflow-y-auto soft-scrollbar px-4 py-4">
              <ExamSearch
                onSearch={(next) => {
                  setFilters((prev) => {
                    const unchanged = ["category", "board", "state", "level", "status"].every(
                      (key) => (prev[key] || "") === (next[key] || "")
                    );
                    if (!unchanged) setCurrentPage(1);
                    return unchanged ? prev : next;
                  });
                }}
                initialFilters={filters}
              />
            </div>
          </div>
        </div>
      )}

      {error && <p className="text-sm text-danger py-4" role="alert">{error}</p>}

      <div className="card overflow-hidden">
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
  );
};

export default Exams;
