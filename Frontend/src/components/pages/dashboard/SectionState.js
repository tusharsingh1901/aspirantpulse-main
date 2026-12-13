export const CardSkeleton = ({ rows = 3, className = "h-16" }) => (
  <div className="space-y-2" aria-hidden>
    {Array.from({ length: rows }).map((_, index) => (
      <div key={index} className={`${className} skeleton`} />
    ))}
  </div>
);

const SectionState = ({
  loading,
  error,
  empty,
  emptyText,
  emptyAction,
  onRetry,
  skeleton,
  inset = false,
  children,
}) => {
  const pad = inset ? "px-4 py-4" : "py-2";
  if (loading) {
    return (
      <div role="status" aria-live="polite" className={inset ? "p-4" : ""}>
        <span className="sr-only">Loading</span>
        {skeleton || <CardSkeleton />}
      </div>
    );
  }

  if (error) {
    return (
      <div className={`flex flex-wrap items-center gap-3 ${pad}`} role="alert">
        <p className="text-sm text-ink-2">{error}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="btn btn--quiet btn--sm">
            Try again
          </button>
        )}
      </div>
    );
  }

  if (empty) {
    return (
      <div className={`flex flex-wrap items-center gap-3 ${pad}`}>
        <p className="text-sm text-muted">{emptyText}</p>
        {emptyAction}
      </div>
    );
  }

  return children;
};

export default SectionState;
