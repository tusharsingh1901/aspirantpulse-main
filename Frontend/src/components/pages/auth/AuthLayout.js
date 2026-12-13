import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getAllExams } from "../../../services/exams/examService";
import { FALLBACK_EXAMS } from "../home/landingCatalog";
import { brandAssets } from "../../../utils/brandAssets";

const BOARD_LABEL = { StatePSC: "State PSC" };

const BOARD_ACCENT = {
  UPSC: "var(--color-accent)",
  SSC: "var(--color-success)",
  IBPS: "var(--color-warn)",
  SBI: "var(--color-warn)",
  RBI: "var(--color-cotton)",
  NABARD: "var(--color-success)",
  LIC: "var(--color-warn)",
  RRB: "var(--color-error)",
  "State PSC": "var(--color-info)",
  Defence: "var(--color-error)",
  NTA: "var(--color-accent)",
  Teaching: "var(--color-success)",
};

const EXTRA_EXAMS = [
  { shortTitle: "SSC CHSL", board: "SSC" },
  { shortTitle: "SSC MTS", board: "SSC" },
  { shortTitle: "SSC GD Constable", board: "SSC" },
  { shortTitle: "IBPS Clerk", board: "IBPS" },
  { shortTitle: "SBI PO", board: "SBI" },
  { shortTitle: "RBI Grade B", board: "RBI" },
  { shortTitle: "NABARD Grade A", board: "NABARD" },
  { shortTitle: "LIC AAO", board: "LIC" },
  { shortTitle: "RRB Group D", board: "RRB" },
  { shortTitle: "RRB ALP", board: "RRB" },
  { shortTitle: "UPSC NDA", board: "UPSC" },
  { shortTitle: "UPSC CDS", board: "UPSC" },
  { shortTitle: "UPSC CAPF", board: "UPSC" },
  { shortTitle: "AFCAT", board: "Defence" },
  { shortTitle: "BPSC CCE", board: "State PSC" },
  { shortTitle: "RPSC RAS", board: "State PSC" },
  { shortTitle: "MPSC Rajyaseva", board: "State PSC" },
  { shortTitle: "UGC NET", board: "NTA" },
  { shortTitle: "KVS PRT / TGT", board: "Teaching" },
  { shortTitle: "DSSSB", board: "State PSC" },
];

const COLUMN_CONFIG = [
  { speed: "28s", reverse: false },
  { speed: "34s", reverse: true },
  { speed: "30s", reverse: false },
];

const AuthLayout = ({ title, children }) => {
  const [exams, setExams] = useState(FALLBACK_EXAMS);

  useEffect(() => {
    getAllExams(1, 40)
      .then((data) => {
        if (data.exams?.length) setExams(data.exams);
      })
      .catch(() => setExams(FALLBACK_EXAMS));
  }, []);

  const columns = useMemo(() => {
    const seen = new Set();
    const combined = [];
    for (const item of [...exams, ...EXTRA_EXAMS]) {
      const name = item.shortTitle || item.examName;
      if (!name || seen.has(name)) continue;
      seen.add(name);
      const board = BOARD_LABEL[item.board] || item.board || "Govt";
      combined.push({
        name,
        board,
        accent: BOARD_ACCENT[board] || "var(--color-accent)",
      });
    }
    const cols = [[], [], []];
    combined.forEach((item, index) => {
      cols[index % 3].push(item);
    });
    return cols;
  }, [exams]);

  return (
    <div className="min-h-screen bg-paper grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <aside className="auth-showcase hidden lg:flex flex-col border-r border-rule px-10 py-10 overflow-hidden">
        <div className="flex items-center justify-between gap-4 shrink-0">
          <Link to="/" className="w-fit" aria-label="AspirantPulse home">
            <span className="flex items-center gap-2.5">
              <img src={brandAssets.logoIcon} alt="" width="40" height="40" className="w-10 h-10" />
              <span className="text-xl font-semibold text-cotton tracking-tight">
                Aspirant<span className="text-accent">Pulse</span>
              </span>
            </span>
          </Link>
          <span
            className="text-xs font-medium px-3 py-1 rounded-pill border"
            style={{
              backgroundColor: "color-mix(in oklch, var(--color-accent) 20%, transparent)",
              borderColor: "color-mix(in oklch, var(--color-accent) 45%, transparent)",
              color: "var(--color-cotton)",
            }}
          >
            Central &amp; State Exams
          </span>
        </div>

        <div className="mt-8 shrink-0 max-w-[460px]">
          <p className="text-2xl font-medium text-cotton leading-snug">
            Follow government exams and get alerts for notifications, admit cards and results.
          </p>
        </div>

        <div
          className="auth-marquee auth-marquee-mask relative mt-8 flex-1 min-h-[360px] max-h-[520px] overflow-hidden grid grid-cols-3 gap-3"
          aria-label="Government exams you can follow"
        >
          {columns.map((items, colIndex) => {
            const cfg = COLUMN_CONFIG[colIndex];
            return (
              <div key={colIndex} className="overflow-hidden">
                <ul
                  className={`auth-marquee-track ${cfg.reverse ? "auth-marquee-track-reverse" : ""}`}
                  style={{ "--marquee-dur": cfg.speed }}
                >
                  {[...items, ...items].map((item, idx) => (
                    <li
                      key={`${item.name}-${idx}`}
                      aria-hidden={idx >= items.length ? "true" : undefined}
                      className="auth-exam-tile px-3.5 py-3"
                      style={{ borderLeft: `3px solid ${item.accent}` }}
                    >
                      <p className="text-sm font-medium text-cotton leading-snug">{item.name}</p>
                      <p
                        className="text-xs mt-1 font-medium"
                        style={{ color: "color-mix(in oklch, var(--color-cotton) 62%, transparent)" }}
                      >
                        {item.board}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <p
          className="mt-8 shrink-0 text-sm"
          style={{ color: "color-mix(in oklch, var(--color-cotton) 58%, transparent)" }}
        >
          An aggregator, not a government portal.
        </p>
      </aside>

      <main className="flex items-center justify-center px-4 py-12">
        <div className="auth-card w-full max-w-[400px]">
          <Link to="/" className="lg:hidden mb-8 w-fit flex items-center gap-2.5" aria-label="AspirantPulse home">
            <img src={brandAssets.logoIcon} alt="" width="32" height="32" className="w-8 h-8" />
            <span className="text-lg font-semibold text-ink tracking-tight">
              Aspirant<span className="text-accent">Pulse</span>
            </span>
          </Link>
          <h1 className="text-3xl mb-6">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
};

export default AuthLayout;
export const authFieldClass = "auth-field field";
