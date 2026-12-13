import { useNavigate } from "react-router-dom";
import { Button } from "../../ui";

const steps = [
  {
    title: "Enter details",
    description: "Tell us your state, education and the exam streams you are preparing for.",
  },
  {
    title: "Match exams",
    description: "We score Central and State exams by board, stream, state and education.",
  },
  {
    title: "Follow & verify",
    description: "Follow exams for notification, admit card and result alerts. Always open the official commission link.",
  },
];

const HowItWorks = () => {
  const navigate = useNavigate();

  return (
    <div className="dash-page max-w-[880px]">
      <header className="pb-8 mb-8 border-b border-rule">
        <h1 className="text-3xl">Three steps to stay on the exam calendar</h1>
        <p className="text-lg text-ink-2 leading-relaxed mt-3 max-w-[60ch]">
          Follow government exams and get official-update alerts. We do not apply for you. We help you not miss the dates.
        </p>
      </header>

      <ol className="space-y-0">
        {steps.map(({ title, description }, i) => (
          <li key={title} className="grid grid-cols-[56px_minmax(0,1fr)] gap-4 py-5 border-t border-rule first:border-t-0">
            <span className="fig text-3xl text-muted leading-none" aria-hidden>{i + 1}</span>
            <div>
              <h2 className="text-lg">{title}</h2>
              <p className="text-base text-ink-2 leading-relaxed mt-1 max-w-[60ch]">{description}</p>
            </div>
          </li>
        ))}
      </ol>

      <section className="mt-10 bg-paper-2 rounded-card p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg">Ready to get started?</h2>
          <p className="text-sm text-ink-2 mt-1">Use the assistant to pick your streams, or browse the exam calendar.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => navigate("/assistant")}>Set my exams</Button>
          <Button variant="outline" onClick={() => navigate("/exams")}>Browse exams</Button>
        </div>
      </section>
    </div>
  );
};

export default HowItWorks;
