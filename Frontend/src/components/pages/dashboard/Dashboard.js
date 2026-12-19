import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { UserContext } from "../../../context/UserContext";
import { loadCommandCenter } from "../../../services/dashboard/dashboardService";
import { daysUntil } from "../../../utils/examAction";
import { formatDate } from "../../../utils/localeFormat";
import DashboardStatsRow from "./home/DashboardStatsRow";
import DatesLedger from "./home/DatesLedger";
import DashboardRecommendedRow from "./home/DashboardRecommendedRow";
import DashboardCategoryGrid from "./home/DashboardCategoryGrid";
import DashboardRightPanel from "./home/DashboardRightPanel";

const STREAMS = [
  { id: "all", label: "All exams" },
  { id: "SSC", label: "SSC" },
  { id: "Banking", label: "Banking" },
  { id: "Railways", label: "Railways" },
  { id: "UPSC", label: "UPSC" },
  { id: "State PSC", label: "State PSC" },
  { id: "Teaching", label: "Teaching" },
  { id: "Defence", label: "Defence" },
];

const matchesStream = (exam, stream) => {
  if (!stream || stream === "all") return true;
  const s = stream.toLowerCase();
  const board = (exam.board || "").toLowerCase();
  const cats = (exam.categories || []).map((c) => String(c).toLowerCase());
  if (s === "state psc") return board === "statepsc" || cats.some((c) => c.includes("state"));
  if (s === "banking") return board === "ibps" || board === "sbi" || cats.some((c) => c.includes("bank"));
  if (s === "railways") return board === "rrb" || cats.some((c) => c.includes("rail"));
  return board === s || cats.some((c) => c.includes(s));
};

const emptyPayload = {
  exams: [],
  recommended: [],
  deadlines: [],
  updates: [],
  profile: {},
  snapshot: { eligible: 0, hasProfile: false, deadlinesSoon: 0, admitCards: 0, newResults: 0 },
  source: "fallback",
};

const Dashboard = () => {
  const { isUserLoggedIn } = useContext(UserContext);
  const [data, setData] = useState(emptyPayload);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stream, setStream] = useState(() => {
    try {
      return localStorage.getItem("ap_home_stream") || "all";
    } catch {
      return "all";
    }
  });

  const handleStream = (next) => {
    setStream(next);
    try {
      localStorage.setItem("ap_home_stream", next);
    } catch {
      // ignore storage errors
    }
  };

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const payload = await loadCommandCenter();
      setData(payload);
    } catch {
      setError("Couldn't load your dashboard. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredExams = useMemo(
    () => data.exams.filter((exam) => matchesStream(exam, stream)),
    [data.exams, stream]
  );

  const openNowExams = useMemo(
    () =>
      filteredExams.filter((exam) => {
        if (exam.status !== "apply_open") return false;
        const days = daysUntil(exam.dates?.applyEnd);
        return days === null || days >= 0;
      }),
    [filteredExams]
  );

  const today = new Date().toISOString();

  return (
    <div className="py-6 lg:py-8 space-y-6">
      <header className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted">
            <time dateTime={today.slice(0, 10)}>{formatDate(today, { weekday: "long" })}</time>
          </p>
          <h1 className="text-3xl mt-1">
            {isUserLoggedIn ? "Your exam dashboard" : "Find your next government exam"}
          </h1>
          <p className="text-base text-ink-2 mt-2 max-w-[58ch]">
            {isUserLoggedIn
              ? "Dates, open applications and matches based on the education and eligibility details in your profile."
              : "Look up notifications, admit cards and results. Sign in to filter exams by your education and eligibility."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isUserLoggedIn && (
            <Link to="/signup" className="btn btn--ink">Sign up for matches</Link>
          )}
          <Link to="/exams" className={isUserLoggedIn ? "btn btn--ink" : "btn btn--quiet"}>
            Explore exams
          </Link>
        </div>
      </header>

      <DashboardStatsRow snapshot={data.snapshot} examCount={data.exams.length} />

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by exam stream">
        {STREAMS.map((item) => {
          const active = stream === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => handleStream(item.id)}
              className={`min-h-[36px] px-3 rounded-pill border text-sm font-medium transition-colors duration-micro ${
                active
                  ? "bg-accent text-cotton border-accent"
                  : "bg-cotton text-ink-2 border-rule hover:bg-paper-2"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-x-6 gap-y-8 items-start">
        <div className="min-w-0 space-y-8">
          <DatesLedger exams={filteredExams} loading={loading} error={error} onRetry={load} />
          <DashboardRecommendedRow exams={openNowExams} loading={loading} error={error} onRetry={load} />
          <DashboardCategoryGrid exams={data.exams} />
        </div>

        <DashboardRightPanel
          profile={data.profile}
          updates={data.updates}
          loading={loading}
          error={error}
          onRetry={load}
          isUserLoggedIn={isUserLoggedIn}
        />
      </div>
    </div>
  );
};

export default Dashboard;
