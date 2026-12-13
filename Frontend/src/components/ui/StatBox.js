const StatBox = ({ label, value, highlight = false }) => (
  <div className="border-t border-rule pt-3">
    <p className={`fig text-2xl ${highlight ? 'text-success' : 'text-ink'}`}>{value}</p>
    <p className="text-sm text-muted mt-1">{label}</p>
  </div>
);

export default StatBox;
