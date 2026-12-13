import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getAllExams } from "../../../services/exams/examService";
import { formatDate } from "../../../utils/localeFormat";
import { STATUS_LABELS } from "../../../utils/examConstants";
import { CardSkeleton } from "../dashboard/SectionState";

const DATE_FIELDS = [
  ["notificationDate", "Notification"],
  ["applyStart", "Apply starts"],
  ["applyEnd", "Apply ends"],
  ["admitCardDate", "Admit card"],
  ["examDate", "Exam"],
  ["resultDate", "Result"],
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const toDayKey = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const collectEvents = (exams) => {
  const events = [];
  exams.forEach((exam) => {
    DATE_FIELDS.forEach(([key, label]) => {
      const dayKey = toDayKey(exam.dates?.[key]);
      if (!dayKey) return;
      events.push({
        dayKey,
        date: exam.dates[key],
        label,
        exam,
      });
    });
  });
  return events.sort((a, b) => new Date(a.date) - new Date(b.date));
};

const ExamCalendar = () => {
  const [cursor, setCursor] = useState(() => new Date());
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await getAllExams(1, 100);
        setExams(data.exams || []);
      } catch {
        setError("Couldn't load exam dates. Check your connection and reload.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = cursor.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  const todayKey = toDayKey(new Date());

  const events = useMemo(() => collectEvents(exams), [exams]);
  const eventsByDay = useMemo(() => {
    const map = {};
    events.forEach((event) => {
      if (!map[event.dayKey]) map[event.dayKey] = [];
      map[event.dayKey].push(event);
    });
    return map;
  }, [events]);

  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const monthEvents = events.filter((event) => event.dayKey.startsWith(monthPrefix));
  const cells = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="dash-page">
      <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 mb-6 border-b border-rule">
        <div>
          <h1 className="text-3xl">Exam calendar</h1>
          <p className="text-base text-ink-2 mt-2">Notification, apply, admit card and result dates from published exams.</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="icon-btn"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden />
          </button>
          <p className="text-base font-medium text-ink min-w-[150px] text-center" aria-live="polite">{monthLabel}</p>
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="icon-btn"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" aria-hidden />
          </button>
          <button type="button" onClick={() => setCursor(new Date())} className="btn btn--quiet btn--sm ml-2">
            Today
          </button>
        </div>
      </header>

      {error && <p className="text-sm text-danger mb-4" role="alert">{error}</p>}

      <div className="grid xl:grid-cols-[minmax(0,1fr)_320px] gap-x-8 gap-y-8 items-start">
        <section aria-label={`Calendar for ${monthLabel}`} className="bg-cotton border border-rule rounded-card overflow-hidden">
          <div className="grid grid-cols-7 border-b border-rule bg-paper-2">
            {WEEKDAYS.map((day) => (
              <p key={day} className="text-sm text-muted text-left px-2 py-2">{day}</p>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((day, index) => {
              const edge = (index + 1) % 7 === 0 ? "" : "border-r";
              if (!day) return <div key={`empty-${index}`} className={`min-h-[96px] bg-paper border-b border-rule ${edge}`} />;
              const dayKey = `${monthPrefix}-${String(day).padStart(2, "0")}`;
              const dayEvents = eventsByDay[dayKey] || [];
              const isToday = dayKey === todayKey;
              return (
                <div key={dayKey} className={`min-h-[96px] p-1.5 border-b border-rule ${edge} min-w-0`}>
                  <p
                    className={`fig text-sm w-7 h-7 flex items-center justify-center rounded-full ${
                      isToday ? "bg-board text-board-type" : "text-ink-2"
                    }`}
                  >
                    {day}
                    {isToday && <span className="sr-only">, today</span>}
                  </p>
                  <ul className="mt-1 space-y-1">
                    {dayEvents.slice(0, 2).map((event) => (
                      <li key={`${event.exam._id}-${event.label}`}>
                        <Link
                          to={`/exam/${event.exam._id}`}
                          className="row-link block rounded-input px-1.5 py-1 bg-paper-2 text-xs leading-tight"
                        >
                          <span className="block text-ink truncate">{event.exam.shortTitle || event.exam.examName}</span>
                          <span className="block text-muted truncate">{event.label}</span>
                        </Link>
                      </li>
                    ))}
                    {dayEvents.length > 2 && (
                      <li className="text-xs text-muted px-1.5">
                        <span className="fig">{dayEvents.length - 2}</span> more
                      </li>
                    )}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        <aside aria-labelledby="calendar-month-heading" className="bg-cotton border border-rule rounded-card xl:sticky xl:top-[calc(var(--topbar-height)+var(--space-lg))]">
          <h2 id="calendar-month-heading" className="text-lg px-4 pt-4 pb-2">Dates in {cursor.toLocaleDateString("en-IN", { month: "long" })}</h2>
          {loading && (
            <div className="p-4" role="status">
              <span className="sr-only">Loading dates</span>
              <CardSkeleton rows={4} className="h-10" />
            </div>
          )}
          {!loading && monthEvents.length === 0 && (
            <p className="px-4 pb-4 text-sm text-muted">No published dates this month. Try the next month.</p>
          )}
          <ol>
            {monthEvents.slice(0, 8).map((event) => (
              <li key={`${event.exam._id}-${event.dayKey}-${event.label}`} className="border-t border-rule">
                <Link to={`/exam/${event.exam._id}`} className="row-link grid grid-cols-[64px_minmax(0,1fr)] gap-3 px-4 py-3">
                  <span className="fig text-sm text-ink">{formatDate(event.date, { year: undefined })}</span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink truncate">{event.exam.shortTitle || event.exam.examName}</span>
                    <span className="block text-sm text-muted">
                      {event.label}, {(STATUS_LABELS[event.exam.status] || event.exam.status || "").toLowerCase()}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
};

export default ExamCalendar;
