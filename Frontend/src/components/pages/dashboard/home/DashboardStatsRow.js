const Figure = ({ label, value, hint }) => (
  <div className="metric-card min-w-0">
    <dt className="text-sm text-muted">{label}</dt>
    <dd className="mt-1">
      <span className="fig text-2xl text-ink">{value}</span>
      {hint && <span className="block text-xs text-muted mt-1">{hint}</span>}
    </dd>
  </div>
);

const DashboardStatsRow = ({ snapshot, examCount }) => (
  <dl className="grid grid-cols-2 xl:grid-cols-4 gap-3" aria-label="Overview">
    <Figure label="Exams tracked" value={examCount} hint="In the published calendar" />
    <Figure label="Deadlines coming up" value={snapshot.deadlinesSoon} hint="Apply dates closing soon" />
    <Figure label="Admit cards out" value={snapshot.admitCards} hint="Download from official sites" />
    <Figure label="Results out" value={snapshot.newResults} hint="Declared by the boards" />
  </dl>
);

export default DashboardStatsRow;
