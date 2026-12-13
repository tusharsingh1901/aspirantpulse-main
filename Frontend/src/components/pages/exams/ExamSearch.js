import { useState, useEffect } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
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

const FilterSection = ({ title, children, defaultOpen = true }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-t border-rule py-2">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex items-center justify-between w-full min-h-[40px] px-2 rounded-input text-sm font-medium text-ink hover:bg-paper-2 active:bg-paper-3"
      >
        {title}
        {open ? <ChevronUp className="w-4 h-4 text-muted" aria-hidden /> : <ChevronDown className="w-4 h-4 text-muted" aria-hidden />}
      </button>
      {open && <div className="pt-1 pb-2">{children}</div>}
    </div>
  );
};

const RadioItem = ({ name, label, checked, onSelect, value }) => (
  <label className="flex items-center gap-2.5 min-h-[36px] cursor-pointer group">
    <input
      type="radio"
      name={name}
      value={value}
      checked={checked}
      onChange={() => onSelect(value)}
      onClick={() => checked && onSelect("")}
      className="w-4 h-4 cursor-pointer"
    />
    <span className={`text-sm ${checked ? "text-ink font-medium" : "text-ink-2 group-hover:text-ink"}`}>
      {label}
    </span>
  </label>
);

const ExamSearch = ({ onSearch, initialFilters = {} }) => {
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS, ...initialFilters });
  const [showAllStates, setShowAllStates] = useState(false);

  const selectFilter = (field, value) => {
    setFilters((prev) => ({
      ...prev,
      [field]: prev[field] === value ? "" : value,
    }));
  };

  const clearAll = () => setFilters(EMPTY_FILTERS);

  useEffect(() => {
    setFilters((prev) => ({ ...EMPTY_FILTERS, ...initialFilters }));
  }, [initialFilters]);

  useEffect(() => {
    onSearch(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const activeCount = Object.values(filters).filter(Boolean).length;
  const visibleStates = showAllStates ? INDIAN_STATES : INDIAN_STATES.slice(0, 8);

  return (
    <div>
      {activeCount > 0 && (
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-muted"><span className="fig">{activeCount}</span> filter{activeCount > 1 ? "s" : ""} on</span>
          <button
            type="button"
            onClick={clearAll}
            className="btn btn--ghost btn--sm"
          >
            <X className="w-3.5 h-3.5" aria-hidden /> Clear all
          </button>
        </div>
      )}

      <FilterSection title="Category" defaultOpen={!filters.category}>
        {EXAM_CATEGORIES.map((cat) => (
          <RadioItem
            key={cat}
            name="filter-category"
            value={cat}
            label={cat}
            checked={filters.category === cat}
            onSelect={(value) => selectFilter("category", value)}
          />
        ))}
      </FilterSection>

      <FilterSection title="Board" defaultOpen={false}>
        {EXAM_BOARDS.map((board) => (
          <RadioItem
            key={board}
            name="filter-board"
            value={board}
            label={board}
            checked={filters.board === board}
            onSelect={(value) => selectFilter("board", value)}
          />
        ))}
      </FilterSection>

      <FilterSection title="Status" defaultOpen={false}>
        {EXAM_STATUSES.map((status) => (
          <RadioItem
            key={status}
            name="filter-status"
            value={status}
            label={STATUS_LABELS[status]}
            checked={filters.status === status}
            onSelect={(value) => selectFilter("status", value)}
          />
        ))}
      </FilterSection>

      <FilterSection title="Level" defaultOpen={false}>
        {EXAM_LEVELS.map((level) => (
          <RadioItem
            key={level}
            name="filter-level"
            value={level}
            label={level}
            checked={filters.level === level}
            onSelect={(value) => selectFilter("level", value)}
          />
        ))}
      </FilterSection>

      <FilterSection title="State" defaultOpen={false}>
        {visibleStates.map((state) => (
          <RadioItem
            key={state}
            name="filter-state"
            value={state}
            label={state}
            checked={filters.state === state}
            onSelect={(value) => selectFilter("state", value)}
          />
        ))}
        {!showAllStates && (
          <button
            type="button"
            onClick={() => setShowAllStates(true)}
            className="btn btn--ghost btn--sm mt-1 -ml-3"
          >
            Show more states
          </button>
        )}
      </FilterSection>
    </div>
  );
};

export default ExamSearch;
