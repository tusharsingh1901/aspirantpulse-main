import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

const CATEGORIES = [
  { label: "Central govt", cat: "Civil Services" },
  { label: "State govt", cat: "Civil Services" },
  { label: "Banking", cat: "Banking" },
  { label: "Railways", cat: "Railways" },
  { label: "Defence", cat: "Defence" },
  { label: "Teaching", cat: "Teaching" },
  { label: "Police", cat: "Police" },
  { label: "All exams", cat: "" },
];

const countFor = (exams, cat) =>
  exams.filter((e) => (e.categories || []).includes(cat) || e.board === cat).length;

const DashboardCategoryGrid = ({ exams = [] }) => (
  <section aria-labelledby="home-categories-heading">
    <h2 id="home-categories-heading" className="text-xl mb-3">
      Browse by category
    </h2>
    <ul className="grid grid-cols-2 sm:grid-cols-4 border-t border-l border-rule rounded-card overflow-hidden bg-cotton">
      {CATEGORIES.map((item) => {
        const to = item.cat ? `/exams?cat=${encodeURIComponent(item.cat)}` : "/exams";
        const n = item.cat && exams.length ? countFor(exams, item.cat) : null;
        return (
          <li key={item.label} className="border-r border-b border-rule">
            <Link to={to} className="row-link group flex items-center justify-between gap-2 px-4 py-3 h-full">
              <span className="min-w-0">
                <span className="block text-base font-medium text-ink">{item.label}</span>
                {n !== null && (
                  <span className="block text-sm text-muted">
                    <span className="fig">{n}</span> {n === 1 ? "exam" : "exams"}
                  </span>
                )}
              </span>
              <ChevronRight className="w-4 h-4 text-muted shrink-0" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  </section>
);

export default DashboardCategoryGrid;
