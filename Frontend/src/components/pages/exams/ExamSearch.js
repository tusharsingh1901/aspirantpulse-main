import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  EXAM_BOARDS,
  EXAM_CATEGORIES,
  EXAM_LEVELS,
  EXAM_STATUSES,
  INDIAN_STATES,
  STATUS_LABELS,
} from "../../../utils/examConstants";

const EMPTY_FILTERS = {
  category: "",
  board: "",
  state: "",
  level: "",
  status: "",
};

const Chip = ({ pressed, onClick, children }) => (
  <button type="button" aria-pressed={pressed} onClick={onClick} className="filter-chip">
    {children}
  </button>
);

const FilterGroup = ({ title, children }) => (
  <fieldset className="min-w-0">
    <legend className="text-xs font-medium text-muted mb-2">{title}</legend>
    <div className="flex flex-wrap gap-1.5">{children}</div>
  </fieldset>
);

const ExamSearch = ({ onSearch, initialFilters = {} }) => {
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS, ...initialFilters });
  const [showAllStates, setShowAllStates] = useState(Boolean(initialFilters.state));

  const selectFilter = (field, value) => {
    setFilters((prev) => ({
      ...prev,
      [field]: prev[field] === value ? "" : value,
    }));
  };

  const clearAll = () => setFilters(EMPTY_FILTERS);

  useEffect(() => {
    onSearch(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const activeCount = Object.values(filters).filter(Boolean).length;
  const visibleStates = showAllStates ? INDIAN_STATES : INDIAN_STATES.slice(0, 8);

  return (
    <div className="space-y-4">
      {activeCount > 0 && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted">
            <span className="fig">{activeCount}</span> filter{activeCount > 1 ? "s" : ""} on
          </span>
          <button type="button" onClick={clearAll} className="btn btn--ghost btn--sm">
            <X className="w-3.5 h-3.5" aria-hidden /> Clear all
          </button>
        </div>
      )}

      <FilterGroup title="Category">
        {EXAM_CATEGORIES.map((cat) => (
          <Chip key={cat} pressed={filters.category === cat} onClick={() => selectFilter("category", cat)}>
            {cat}
          </Chip>
        ))}
      </FilterGroup>

      <FilterGroup title="Board">
        {EXAM_BOARDS.map((board) => (
          <Chip key={board} pressed={filters.board === board} onClick={() => selectFilter("board", board)}>
            {board}
          </Chip>
        ))}
      </FilterGroup>

      <FilterGroup title="Status">
        {EXAM_STATUSES.map((status) => (
          <Chip key={status} pressed={filters.status === status} onClick={() => selectFilter("status", status)}>
            {STATUS_LABELS[status]}
          </Chip>
        ))}
      </FilterGroup>

      <FilterGroup title="Level">
        {EXAM_LEVELS.map((level) => (
          <Chip key={level} pressed={filters.level === level} onClick={() => selectFilter("level", level)}>
            {level}
          </Chip>
        ))}
      </FilterGroup>

      <FilterGroup title="State">
        {visibleStates.map((state) => (
          <Chip key={state} pressed={filters.state === state} onClick={() => selectFilter("state", state)}>
            {state}
          </Chip>
        ))}
        {!showAllStates && (
          <button type="button" onClick={() => setShowAllStates(true)} className="filter-chip">
            More states
          </button>
        )}
      </FilterGroup>
    </div>
  );
};

export default ExamSearch;
