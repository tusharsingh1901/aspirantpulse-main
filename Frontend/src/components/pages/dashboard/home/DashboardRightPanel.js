import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { UPDATE_TYPE_LABELS } from "../../../../utils/examConstants";
import SectionState, { CardSkeleton } from "../SectionState";

const ProfileTasks = ({ profile, isUserLoggedIn }) => {
  const steps = [
    { label: "Personal information", done: Boolean(profile?.age || isUserLoggedIn) },
    { label: "Education details", done: Boolean(profile?.education) },
    { label: "Preferences", done: Boolean(profile?.interests?.length || profile?.state) },
    { label: "Experience details", done: false },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <section aria-labelledby="home-profile-heading" className="card p-5">
      <h2 id="home-profile-heading" className="text-lg">
        Eligibility profile
      </h2>
      <p className="text-sm text-muted mt-1">
        {isUserLoggedIn ? (
          <>
            <span className="fig text-ink">{doneCount}</span> of <span className="fig">{steps.length}</span> done. A full profile filters exams to the ones you qualify for.
          </>
        ) : (
          "Sign in and add your education details to see exams you are eligible for."
        )}
      </p>
      <ul className="mt-3 border-t border-rule">
        {steps.map((step) => (
          <li key={step.label} className="flex items-center justify-between gap-3 py-2.5 border-b border-rule text-sm">
            <span className="text-ink">{step.label}</span>
            {step.done ? (
              <span className="tag tag--done">Completed</span>
            ) : (
              <span className="tag">Not started</span>
            )}
          </li>
        ))}
      </ul>
      <Link to={isUserLoggedIn ? "/assistant" : "/signup"} className="btn btn--ink w-full mt-4">
        {isUserLoggedIn ? "Complete profile" : "Sign up to personalize"}
      </Link>
    </section>
  );
};

const UpdatesList = ({ updates, loading, error, onRetry }) => (
  <section aria-labelledby="home-updates-heading" className="card overflow-hidden">
    <div className="flex items-end justify-between gap-3 px-4 pt-4 pb-2">
      <h2 id="home-updates-heading" className="text-lg">
        Latest updates
      </h2>
      <Link to="/important-updates" className="link text-sm shrink-0">
        All updates
      </Link>
    </div>
    <SectionState
      loading={loading}
      error={error}
      empty={!updates.length}
      emptyText="No updates published yet."
      onRetry={onRetry}
      inset
      skeleton={<CardSkeleton rows={3} className="h-10" />}
    >
      <ul>
        {updates.slice(0, 4).map((item) => (
          <li key={item._id || item.title} className="border-t border-rule">
            <Link
              to={item.examId?._id ? `/exam/${item.examId._id}` : "/important-updates"}
              className="row-link flex items-start gap-2 px-4 py-3"
            >
              <span className="flex-1 min-w-0">
                <span className="block text-xs text-muted">{UPDATE_TYPE_LABELS[item.type] || "Update"}</span>
                <span className="block text-sm font-medium text-ink">{item.title}</span>
                {item.body && <span className="block text-sm text-ink-2 leading-snug mt-0.5">{item.body}</span>}
              </span>
              <ChevronRight className="w-4 h-4 text-muted shrink-0 mt-4" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </SectionState>
  </section>
);

const DashboardRightPanel = ({ profile, updates, loading, error, onRetry, isUserLoggedIn }) => (
  <aside className="space-y-4 xl:sticky xl:top-[calc(var(--topbar-height)+var(--space-lg))]">
    <ProfileTasks profile={profile} isUserLoggedIn={isUserLoggedIn} />
    <UpdatesList updates={updates} loading={loading} error={error} onRetry={onRetry} />
  </aside>
);

export default DashboardRightPanel;
