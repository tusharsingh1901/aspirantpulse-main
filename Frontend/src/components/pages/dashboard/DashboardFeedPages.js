import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { loadCommandCenter } from "../../../services/dashboard/dashboardService";
import UpcomingDeadlines from "./UpcomingDeadlines";
import ImportantUpdates from "./ImportantUpdates";
import AdmitCardResults from "./AdmitCardResults";

const emptyPayload = {
  deadlines: [],
  admitAndResults: [],
  updates: [],
};

const FeedPageShell = ({ title, subtitle, backTo = "/", children }) => (
  <div className="dash-page max-w-[880px] space-y-6 pb-10">
    <header className="pb-6 border-b border-rule">
      <nav aria-label="Breadcrumb" className="text-sm text-muted mb-3">
        <Link to={backTo} className="link">Home</Link>
      </nav>
      <h1 className="text-3xl font-semibold text-ink">{title}</h1>
      {subtitle && <p className="text-base text-ink-2 mt-2 max-w-[60ch]">{subtitle}</p>}
    </header>
    {children}
  </div>
);

const useDashboardFeed = () => {
  const [data, setData] = useState(emptyPayload);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const payload = await loadCommandCenter();
      setData({
        deadlines: payload.deadlines || [],
        admitAndResults: payload.admitAndResults || [],
        updates: payload.updates || [],
      });
    } catch {
      setError("Couldn't load this list. Try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { data, loading, error, load };
};

export const DeadlinesListPage = () => {
  const { data, loading, error, load } = useDashboardFeed();

  return (
    <FeedPageShell
      title="Upcoming deadlines"
      subtitle="Application closes, correction windows, and exam dates from the official calendar."
    >
      <UpcomingDeadlines
        deadlines={data.deadlines}
        loading={loading}
        error={error}
        onRetry={load}
        previewLimit={null}
        viewAllTo={null}
        hideHeader
      />
    </FeedPageShell>
  );
};

export const ImportantUpdatesListPage = () => {
  const { data, loading, error, load } = useDashboardFeed();

  return (
    <FeedPageShell
      title="Important updates"
      subtitle="Notifications, date changes, admit card and result announcements."
    >
      <ImportantUpdates
        updates={data.updates}
        loading={loading}
        error={error}
        onRetry={load}
        previewLimit={null}
        viewAllTo={null}
        hideHeader
      />
    </FeedPageShell>
  );
};

export const AdmitCardResultsListPage = () => {
  const { data, loading, error, load } = useDashboardFeed();

  return (
    <FeedPageShell
      title="Admit cards & results"
      subtitle="Released hall tickets and results, plus exams where admit cards are not out yet."
    >
      <AdmitCardResults
        exams={data.admitAndResults}
        loading={loading}
        error={error}
        onRetry={load}
        previewLimit={null}
        viewAllTo={null}
        hideHeader
      />
    </FeedPageShell>
  );
};
