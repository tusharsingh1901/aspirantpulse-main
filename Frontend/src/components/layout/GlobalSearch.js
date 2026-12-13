import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Search, X } from "lucide-react";
import { getDashboardCatalog, searchCommandCenter, searchExamsRemote } from "../../services/dashboard/dashboardService";
import { notificationHref } from "../pages/home/landingCatalog";

const Group = ({ title, items, getHref, getLabel, onPick }) => {
  if (!items.length) return null;
  return (
    <div>
      <p className="px-3 pt-3 pb-1 text-xs text-muted">{title}</p>
      {items.map((exam) => {
        const target = getHref(exam);
        const label = getLabel(exam);
        const key = `${title}-${exam._id || exam.shortTitle}`;
        return target.external ? (
          <a
            key={key}
            href={target.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onPick}
            className="row-link block px-3 py-2 text-sm text-ink"
          >
            {label}
          </a>
        ) : (
          <Link
            key={key}
            to={target.href}
            onClick={onPick}
            className="row-link block px-3 py-2 text-sm text-ink"
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
};

const GlobalSearch = ({ compact = false, wide = false }) => {
  const { pathname } = useLocation();
  const rootRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [exams, setExams] = useState([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    setOpen(false);
    setQuery("");
  }, [pathname]);

  useEffect(() => {
    if (!open && !wide) return;
    getDashboardCatalog().then((data) => setExams(data.exams || []));
  }, [open, wide]);

  useEffect(() => {
    if ((!open && !wide) || query.trim().length < 2) return undefined;
    const handle = setTimeout(async () => {
      setSearching(true);
      const remote = await searchExamsRemote(query);
      setSearching(false);
      if (remote?.length) {
        setExams((current) => {
          const seen = new Set(remote.map((exam) => exam._id || exam.shortTitle));
          return [...remote, ...current.filter((exam) => !seen.has(exam._id || exam.shortTitle))];
        });
      }
    }, 300);
    return () => clearTimeout(handle);
  }, [open, wide, query]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onClick = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const results = useMemo(() => searchCommandCenter(exams, query), [exams, query]);
  const hasQuery = query.trim().length > 0;
  const empty = hasQuery && !results.exams.length && !results.notifications.length && !results.admitCards.length && !results.results.length;
  const close = () => setOpen(false);
  const showPanel = wide ? hasQuery || open : open;

  if (wide) {
    return (
      <div className="relative w-full" ref={rootRef}>
        <div className="flex items-center gap-2 h-10 px-3 rounded-input border border-muted bg-cotton hover:bg-paper focus-within:outline focus-within:outline-2 focus-within:outline-focus focus-within:-outline-offset-1">
          <Search className="w-[18px] h-[18px] text-ink-muted shrink-0" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder="Search exams, admit cards, results"
            aria-label="Search exams, admit cards and results"
            className="flex-1 min-w-0 bg-transparent text-sm text-ink placeholder:text-muted outline-none"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} className="icon-btn w-7 h-7" aria-label="Clear search">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        {showPanel && (
          <div className="absolute left-0 right-0 mt-2 rounded-card border border-rule bg-cotton z-[var(--z-dropdown)] shadow-float" role="dialog" aria-label="Search">
            <div className="max-h-80 overflow-y-auto pb-2">
              {!hasQuery && <p className="px-3 py-4 text-sm text-ink-muted">Type an exam, admit card or result.</p>}
              {searching && <p className="px-3 py-2 text-xs text-ink-muted">Searching…</p>}
              {empty && !searching && <p className="px-3 py-4 text-sm text-ink-muted">No matches. Try SSC CGL or IBPS PO.</p>}
              <Group title="Exams" items={results.exams} onPick={close} getLabel={(exam) => exam.shortTitle || exam.examName} getHref={(exam) => ({ href: exam._id ? `/exam/${exam._id}` : "/exams", external: false })} />
              <Group title="Notifications" items={results.notifications} onPick={close} getLabel={(exam) => `${exam.shortTitle} notification`} getHref={(exam) => ({ href: notificationHref(exam), external: /^https?:/.test(notificationHref(exam)) })} />
              <Group title="Admit cards" items={results.admitCards} onPick={close} getLabel={(exam) => `${exam.shortTitle} admit card`} getHref={(exam) => ({ href: exam.officialLinks?.admitCard || (exam._id ? `/exam/${exam._id}` : "/exams"), external: Boolean(exam.officialLinks?.admitCard) })} />
              <Group title="Results" items={results.results} onPick={close} getLabel={(exam) => `${exam.shortTitle} result`} getHref={(exam) => ({ href: exam.officialLinks?.result || "/results", external: Boolean(exam.officialLinks?.result) })} />
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={compact ? "icon-btn" : "btn btn--quiet"}
        aria-expanded={open}
        aria-label="Search exams, notifications, results"
      >
        <Search className="w-4 h-4" />
        {!compact && <span className="text-sm whitespace-nowrap">Search</span>}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[min(92vw,360px)] rounded-card border border-rule bg-cotton z-[var(--z-dropdown)] shadow-float" role="dialog" aria-label="Search">
          <div className="flex items-center gap-2 px-3 py-2 border-b border-rule">
            <Search className="w-4 h-4 text-ink-muted" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search exams, admit cards, results"
              aria-label="Search exams, admit cards and results"
              className="flex-1 min-w-0 bg-transparent text-base text-ink placeholder:text-muted outline-none"
            />
            <button type="button" onClick={close} aria-label="Close search" className="icon-btn w-8 h-8">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto pb-2">
            {!hasQuery && <p className="px-3 py-4 text-sm text-ink-muted">Type an exam, admit card or result.</p>}
            {searching && <p className="px-3 py-2 text-xs text-ink-muted">Searching…</p>}
            {empty && !searching && <p className="px-3 py-4 text-sm text-ink-muted">No matches. Try SSC CGL or IBPS PO.</p>}
            <Group title="Exams" items={results.exams} onPick={close} getLabel={(exam) => exam.shortTitle || exam.examName} getHref={(exam) => ({ href: exam._id ? `/exam/${exam._id}` : "/exams", external: false })} />
            <Group title="Notifications" items={results.notifications} onPick={close} getLabel={(exam) => `${exam.shortTitle} notification`} getHref={(exam) => ({ href: notificationHref(exam), external: /^https?:/.test(notificationHref(exam)) })} />
            <Group title="Admit cards" items={results.admitCards} onPick={close} getLabel={(exam) => `${exam.shortTitle} admit card`} getHref={(exam) => ({ href: exam.officialLinks?.admitCard || (exam._id ? `/exam/${exam._id}` : "/exams"), external: Boolean(exam.officialLinks?.admitCard) })} />
            <Group title="Results" items={results.results} onPick={close} getLabel={(exam) => `${exam.shortTitle} result`} getHref={(exam) => ({ href: exam.officialLinks?.result || "/results", external: Boolean(exam.officialLinks?.result) })} />
          </div>
        </div>
      )}
    </div>
  );
};

export default GlobalSearch;
