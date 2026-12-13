import { useNavigate } from "react-router-dom";
import { Button } from "../../ui";

const About = () => {
  const navigate = useNavigate();

  const values = [
    { title: "Our mission", description: "Make exam notifications, admit cards and results easy to follow, without missing official dates." },
    { title: "Who we serve", description: "UPSC, SSC, banking, railway, teaching, defence and state-exam aspirants." },
    { title: "Trust & transparency", description: "We publish an admin-curated calendar and link to official boards. Always verify on the commission site." },
  ];

  return (
    <div className="dash-page max-w-[880px]">
      <header className="pb-8 mb-8 border-b border-rule">
        <h1 className="text-3xl">About AspirantPulse</h1>
        <p className="text-lg text-ink-2 leading-relaxed mt-3 max-w-[60ch]">
          An aggregator for Indian government exam dates and official updates. Follow exams, get alerts, and open the commission website before you apply.
        </p>
      </header>

      <dl className="grid md:grid-cols-[200px_minmax(0,1fr)] gap-x-10">
        {values.map(({ title, description }) => (
          <div key={title} className="contents">
            <dt className="text-base font-medium text-ink pt-4 md:pb-4 md:border-t border-rule">{title}</dt>
            <dd className="text-base text-ink-2 leading-relaxed pb-4 md:pt-4 border-b md:border-b-0 md:border-t border-rule">{description}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-10 bg-paper-2 rounded-card p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg">Ready to follow your exams?</h2>
          <p className="text-sm text-ink-2 mt-1">Tell us what you are preparing for, then follow exams for alerts.</p>
        </div>
        <Button onClick={() => navigate("/assistant")}>Set my exams</Button>
      </section>
    </div>
  );
};

export default About;
