import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Bell, BellRing, Check, ExternalLink, Info } from "lucide-react";
import { resolveExam } from "../../../services/exams/examService";
import { useFollowedExam } from "../../../context/FollowsContext";
import ChatBot from "../../common/chatbot/ChatBot";
import ExamStatusTag from "../../common/examStatusTag/ExamStatusTag";
import DisplayMarkdown from "../schemeDetails/components/DisplayMarkdown";
import { formatDate } from "../../../utils/localeFormat";
import { UPDATE_TYPE_LABELS } from "../../../utils/examConstants";
import { daysUntil, primaryAction } from "../../../utils/examAction";
import { nextMilestone, urgencyClass } from "../../../utils/examDates";
import { CardSkeleton } from "../dashboard/SectionState";

const TIMELINE = [
  ["notificationDate", "Notification"],
  ["applyStart", "Apply starts"],
  ["applyEnd", "Apply ends"],
  ["correctionEnd", "Correction ends"],
  ["admitCardDate", "Admit card"],
  ["examDate", "Exam"],
  ["resultDate", "Result"],
];

const OFFICIAL_LINKS = [
  ["notification", "Notification"],
  ["apply", "Apply"],
  ["admitCard", "Admit card"],
  ["result", "Result"],
];

const BOARD_LABEL = { StatePSC: "State PSC" };

const NextDate = ({ exam }) => {
  const next = nextMilestone(exam);
  if (next.state !== "upcoming") return null;
  return (
    <div className="flex items-baseline gap-3">
      <p className={`fig text-3xl leading-none ${urgencyClass(next.days)}`}>
        {next.days === 0 ? "Today" : next.days}
      </p>
      <p className="text-sm text-ink-2">
        {next.days === 0 ? "" : next.days === 1 ? "day to " : "days to "}
        {next.label.toLowerCase()}, <span className="fig">{formatDate(next.value)}</span>
      </p>
    </div>
  );
};

const Timeline = ({ dates }) => {
  const next = TIMELINE.map(([key]) => ({ key, days: daysUntil(dates[key]) }))
    .filter((item) => item.days !== null && item.days >= 0)
    .sort((a, b) => a.days - b.days)[0]?.key;

  return (
    <ol className="relative">
      {TIMELINE.map(([key, label]) => {
        const days = daysUntil(dates[key]);
        const passed = days !== null && days < 0;
        const isNext = key === next;
        return (
          <li key={key} className="group relative flex gap-3 pb-4 last:pb-0">
            <span
              className={`relative z-[var(--z-base)] mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                passed
                  ? "bg-ink border-ink text-board-type"
                  : isNext
                    ? "bg-cotton border-ink border-2"
                    : "bg-cotton border-rule-2"
              }`}
              aria-hidden
            >
              {passed && <Check className="w-3 h-3" strokeWidth={3} />}
            </span>
            <span className="absolute left-[9px] top-6 bottom-0 w-px bg-rule group-last:hidden" aria-hidden />
            <div className="min-w-0 flex-1 flex items-baseline justify-between gap-3">
              <p className={`text-sm ${isNext ? "font-medium text-ink" : passed ? "text-muted" : "text-ink-2"}`}>
                {label}
                {isNext && <span className="sr-only">, next</span>}
                {passed && <span className="sr-only">, passed</span>}
              </p>
              <p className={`fig text-sm text-right ${dates[key] ? (isNext ? "text-ink" : "text-muted") : "text-muted"}`}>
                {formatDate(dates[key]) || "Not announced"}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
};

const ExamDetails = () => {
  const { id } = useParams();
  const [exam, setExam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { isSaved, isSaving, toggleSave } = useFollowedExam(id);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setExam(await resolveExam(id));
        setError(null);
      } catch {
        setError("Failed to fetch exam details");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) {
    return (
      <div className="dash-page" role="status" aria-live="polite">
        <span className="sr-only">Loading exam</span>
        <div className="skeleton h-4 w-40" />
        <div className="skeleton h-9 w-2/3 mt-4" />
        <div className="mt-8"><CardSkeleton rows={4} className="h-16" /></div>
      </div>
    );
  }

  if (error || !exam) {
    return (
      <div className="dash-page" role="alert">
        <h1 className="text-2xl">{error ? "This exam didn't load" : "Exam not found"}</h1>
        <p className="text-base text-ink-2 mt-2">
          {error ? "Check your connection, then reload the page." : "It may have been removed from the calendar."}
        </p>
        <Link to="/exams" className="btn btn--quiet mt-4">Back to all exams</Link>
      </div>
    );
  }

  const dates = exam.dates || {};
  const links = exam.officialLinks || {};
  const meta = [BOARD_LABEL[exam.board] || exam.board, exam.level].filter(Boolean).join(", ");
  const verifiedDate = formatDate(exam.updatedAt || dates.notificationDate);
  const officialAction = primaryAction(exam);

  return (
    <div className="dash-page">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex items-center gap-2">
          <li><Link to="/exams" className="link text-muted">Explore exams</Link></li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="text-ink-2 truncate">{exam.shortTitle}</li>
        </ol>
      </nav>

      <header className="mt-4 pb-6 mb-6 border-b border-rule flex flex-col md:flex-row md:items-end md:justify-between gap-5">
        <div className="min-w-0 space-y-3">
          <h1 className="text-3xl max-w-[28ch]">{exam.examName}</h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-ink-2">
            <ExamStatusTag exam={exam} />
            {meta && <span>{meta}</span>}
            {verifiedDate && <span className="text-muted">Verified <span className="fig">{verifiedDate}</span></span>}
          </div>
          <NextDate exam={exam} />
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {officialAction.external && (
            <a
              href={officialAction.href}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn--quiet"
            >
              {officialAction.label}
              <ExternalLink className="w-4 h-4" aria-hidden />
            </a>
          )}
          <button
            type="button"
            onClick={toggleSave}
            disabled={isSaving}
            aria-busy={isSaving || undefined}
            aria-pressed={isSaved}
            className={`btn ${isSaved ? "btn--quiet" : "btn--ink"}`}
          >
            {isSaved ? <BellRing className="w-4 h-4" aria-hidden /> : <Bell className="w-4 h-4" aria-hidden />}
            {isSaved ? "Following" : "Follow for alerts"}
          </button>
        </div>
      </header>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-x-10 gap-y-8 items-start">
        <div className="min-w-0 space-y-8">
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-cotton border border-rule rounded-card p-4" aria-label="Eligibility at a glance">
            <div>
              <dt className="text-xs text-muted">Education</dt>
              <dd className="text-sm font-medium text-ink mt-0.5">{exam.educationRequired || "Not stated"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Board</dt>
              <dd className="text-sm font-medium text-ink mt-0.5">{BOARD_LABEL[exam.board] || exam.board || "Government"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Level</dt>
              <dd className="text-sm font-medium text-ink mt-0.5">{exam.state ? `${exam.level} (${exam.state})` : exam.level || "Central"}</dd>
            </div>
          </dl>

          <p className="flex gap-2 text-sm text-ink-2 bg-paper-2 rounded-card px-4 py-3">
            <Info className="w-4 h-4 mt-0.5 shrink-0 text-muted" aria-hidden />
            AspirantPulse is an aggregator. Always verify dates and documents on the official commission website.
          </p>

          <section aria-labelledby="exam-about">
            <h2 id="exam-about" className="text-xl mb-3">About this exam</h2>
            <div className="text-base text-ink-2 leading-relaxed max-w-[68ch]">
              <DisplayMarkdown content={exam.detailedDescription_md || "Description will appear when published."} />
            </div>
          </section>

          <section aria-labelledby="exam-eligibility" className="border-t border-rule pt-8">
            <h2 id="exam-eligibility" className="text-xl mb-3">Why you may qualify</h2>
            <div className="text-base text-ink-2 leading-relaxed max-w-[68ch]">
              <DisplayMarkdown content={exam.eligibilityDescription_md || "Eligibility details will appear here."} />
            </div>
            {exam.educationRequired && (
              <dl className="mt-4 flex gap-2 text-base">
                <dt className="text-muted">Education required</dt>
                <dd className="text-ink font-medium">{exam.educationRequired}</dd>
              </dl>
            )}
          </section>

          {exam.updates?.length > 0 && (
            <section aria-labelledby="exam-updates" className="border-t border-rule pt-8">
              <h2 id="exam-updates" className="text-xl mb-3">Published updates</h2>
              <ul className="bg-cotton border border-rule rounded-card">
                {exam.updates.map((update) => (
                  <li key={update._id} className="px-4 py-3 border-t border-rule first:border-t-0">
                    <p className="text-xs text-muted">{UPDATE_TYPE_LABELS[update.type]}</p>
                    <p className="text-base font-medium text-ink">{update.title}</p>
                    {update.body && <p className="text-sm text-ink-2 mt-0.5">{update.body}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="order-first lg:order-none space-y-4 lg:sticky lg:top-[calc(var(--topbar-height)+var(--space-lg))]">
          <section aria-labelledby="exam-timeline" className="bg-cotton border border-rule rounded-card p-4">
            <h2 id="exam-timeline" className="text-lg mb-4">Exam timeline</h2>
            <Timeline dates={dates} />
          </section>
          <section aria-labelledby="exam-links" className="bg-cotton border border-rule rounded-card">
            <h2 id="exam-links" className="text-lg px-4 pt-4 pb-2">Official links</h2>
            <ul>
              {OFFICIAL_LINKS.map(([key, label]) => (
                <li key={key} className="border-t border-rule">
                  {links[key] ? (
                    <a
                      href={links[key]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="row-link flex items-center justify-between gap-3 px-4 py-3 text-sm text-ink"
                    >
                      {label}
                      <ExternalLink className="w-4 h-4 text-muted" aria-hidden />
                      <span className="sr-only">(opens official site)</span>
                    </a>
                  ) : (
                    <p className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-muted">
                      {label}
                      <span>Not published</span>
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
      <ChatBot examId={exam._id} />
    </div>
  );
};

export default ExamDetails;
