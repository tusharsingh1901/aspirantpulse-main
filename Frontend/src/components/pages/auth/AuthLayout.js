import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getAllExams } from "../../../services/exams/examService";
import { brandAssets } from "../../../utils/brandAssets";
import { formatDate } from "../../../utils/localeFormat";

const BOARD_LABEL = { StatePSC: "State PSC" };

const EXTRA_EXAMS = [
  { shortTitle: "SSC CHSL", board: "SSC" },
  { shortTitle: "IBPS Clerk", board: "IBPS" },
  { shortTitle: "SBI PO", board: "SBI" },
  { shortTitle: "RRB Group D", board: "RRB" },
  { shortTitle: "UPSC NDA", board: "UPSC" },
  { shortTitle: "UGC NET", board: "NTA" },
];

const AuthLayout = ({ title, subtitle, children }) => {
  const [exams, setExams] = useState([]);

  useEffect(() => {
    getAllExams(1, 40)
      .then((data) => {
        if (data.exams?.length) setExams(data.exams);
      })
      .catch(() => setExams([]));
  }, []);

  const preview = useMemo(() => {
    const seen = new Set();
    const combined = [];
    for (const item of [...exams, ...EXTRA_EXAMS]) {
      const name = item.shortTitle || item.examName;
      if (!name || seen.has(name)) continue;
      seen.add(name);
      combined.push({
        name,
        board: BOARD_LABEL[item.board] || item.board || "Govt",
        date: item.dates?.applyEnd || item.dates?.examDate || null,
        education: item.educationRequired || "See notification",
      });
    }
    return combined.slice(0, 4);
  }, [exams]);

  return (
    <div className="auth-shell flex items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
      <div className="auth-window grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <main className="flex items-center justify-center px-5 py-8 sm:px-10 sm:py-12">
          <div className="auth-card w-full max-w-[400px]">
            <Link to="/" className="mb-8 w-fit flex items-center gap-2.5" aria-label="AspirantPulse home">
              <img src={brandAssets.logoIcon} alt="" width="36" height="36" className="w-9 h-9" />
              <span className="text-lg font-semibold text-ink tracking-tight">
                Aspirant<span className="text-accent">Pulse</span>
              </span>
            </Link>
            <h1 className="text-3xl">{title}</h1>
            {subtitle && <p className="text-sm text-muted mt-2 mb-6">{subtitle}</p>}
            {!subtitle && <div className="mb-6" />}
            {children}
            <p className="text-xs text-muted mt-8">
              AspirantPulse is an aggregator, not a government portal.{" "}
              <Link to="/privacy" className="link">Privacy Policy</Link>
            </p>
          </div>
        </main>

        <aside className="auth-showcase hidden lg:flex flex-col px-8 py-10 min-w-0" aria-labelledby="auth-showcase-heading">
          <p className="text-xs font-medium tracking-wide uppercase text-cotton/80">For students and aspirants</p>
          <h2 id="auth-showcase-heading" className="text-3xl text-cotton mt-3 max-w-[16ch] leading-tight">
            Find exams that match your eligibility.
          </h2>
          <p className="text-sm text-cotton/85 mt-3 max-w-[38ch] leading-relaxed">
            Browse dates as a guest. Sign in to filter by education, age, state and the exams you are preparing for.
          </p>

          <div className="mt-8 grid grid-cols-2 gap-3">
            <div className="auth-preview-card p-4 min-w-0">
              <p className="text-xs text-muted">Exams in calendar</p>
              <p className="fig text-2xl text-ink mt-1">{exams.length || "—"}</p>
            </div>
            <div className="auth-preview-card p-4 min-w-0">
              <p className="text-xs text-muted">Personal match</p>
              <p className="text-sm font-medium text-ink mt-2 leading-snug">Education and eligibility</p>
            </div>
          </div>

          <div className="auth-preview-card mt-3 p-4 flex-1 min-w-0">
            <p className="text-sm font-medium text-ink">Dates to watch</p>
            <ul className="mt-3 divide-y divide-rule">
              {preview.length === 0 && (
                <li className="py-2.5 text-sm text-muted">Exam dates will appear here when the list is available.</li>
              )}
              {preview.map((item) => (
                <li key={item.name} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="text-sm font-medium text-ink">{item.name}</p>
                  <p className="text-xs text-muted mt-0.5">
                    {item.board} · {item.education}
                    <span className="fig text-ink-2"> · {item.date ? formatDate(item.date) : "Open"}</span>
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default AuthLayout;
export const authFieldClass = "auth-field field";
