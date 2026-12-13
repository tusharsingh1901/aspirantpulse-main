import { JOURNEY_STAGES, journeyState } from "../../../utils/examAction";

const mark = (state) => {
  if (state === "done") return "✓";
  if (state === "current") return "●";
  return "○";
};

const ExamTimeline = ({ exam }) => (
  <ol className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-2" aria-label={`${exam.shortTitle || exam.examName} journey`}>
    {JOURNEY_STAGES.map((stage) => {
      const state = journeyState(exam, stage);
      return (
        <li
          key={stage.key}
          className={`flex items-center gap-2 text-xs ${
            state === "current" ? "text-primary font-semibold" : state === "done" ? "text-ink-muted" : "text-ink-muted/60"
          }`}
        >
          <span aria-hidden className={state === "current" ? "text-primary" : state === "done" ? "text-success" : ""}>
            {mark(state)}
          </span>
          <span>
            {stage.label}
            <span className="sr-only">
              {state === "done" ? ", completed" : state === "current" ? ", current stage" : ", upcoming"}
            </span>
          </span>
        </li>
      );
    })}
  </ol>
);

export default ExamTimeline;
