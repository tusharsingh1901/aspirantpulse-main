const Figure = ({ label, value }) => (
  <div className="min-w-0 sm:border-l sm:border-rule sm:pl-4 first:border-l-0 first:pl-0">
    <dt className="text-sm text-muted">{label}</dt>
    <dd className="fig text-2xl text-ink mt-0.5">{value}</dd>
  </div>
);

const DashboardStatsRow = ({ snapshot, examCount }) => (
  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3" aria-label="Overview">
    <Figure label="Exams tracked" value={examCount} />
    <Figure label="Deadlines coming up" value={snapshot.deadlinesSoon} />
    <Figure label="Admit cards out" value={snapshot.admitCards} />
    <Figure label="Results out" value={snapshot.newResults} />
  </dl>
);

export default DashboardStatsRow;
