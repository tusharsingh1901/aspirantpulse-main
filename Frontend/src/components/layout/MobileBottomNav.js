import { useContext } from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, Compass, IdCard, Bookmark } from "lucide-react";
import { UserContext } from "../../context/UserContext";

const ITEMS = [
  { to: "/", label: "Home", icon: Home },
  { to: "/exams", label: "Explore", icon: Compass },
  { to: "/admit-cards", label: "Admit cards", icon: IdCard },
  { to: "/following", label: "My exams", icon: Bookmark, auth: true },
];

const isActive = (pathname, to) =>
  to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);

const MobileBottomNav = () => {
  const { pathname } = useLocation();
  const { isUserLoggedIn } = useContext(UserContext);

  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-[var(--z-sticky-nav)] h-[var(--mobile-nav-height)] bg-cotton border-t border-rule shadow-[0_-8px_24px_-18px_oklch(20%_0.03_260_/_0.35)]"
    >
      <ul className="grid grid-cols-4 h-full">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item.to);
          const to = item.auth && !isUserLoggedIn ? "/login" : item.to;
          return (
            <li key={item.to}>
              <Link
                to={to}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-1 h-full text-xs font-medium transition-colors duration-short ${
                  active ? "text-accent" : "text-muted hover:text-ink"
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default MobileBottomNav;
