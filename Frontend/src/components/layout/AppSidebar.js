import { Link, useLocation } from "react-router-dom";
import {
  Home,
  Compass,
  CalendarDays,
  IdCard,
  Trophy,
  Bookmark,
  User,
  Bell,
  Settings,
} from "lucide-react";
import { useContext } from "react";
import { UserContext } from "../../context/UserContext";
import { brandAssets } from "../../utils/brandAssets";
import LanguageSwitcher from "../common/languageSwitcher/LanguageSwitcher";

const isActive = (pathname, to) =>
  to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);

const NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/exams", label: "Explore exams", icon: Compass },
  { to: "/calendar", label: "Exam calendar", icon: CalendarDays },
  { to: "/admit-cards", label: "Admit cards", icon: IdCard },
  { to: "/results", label: "Results", icon: Trophy },
];

const PERSONAL = [
  { to: "/following", label: "My exams", icon: Bookmark },
  { to: "/alerts", label: "Notifications", icon: Bell },
  { to: "/profile", label: "My profile", icon: User },
  { to: "/profile#settings", label: "Settings", icon: Settings },
];

const AUTH_ONLY = ["/following", "/profile", "/alerts"];

const AppSidebar = ({ onNavigate }) => {
  const { pathname, hash } = useLocation();
  const { isUserLoggedIn } = useContext(UserContext);

  const renderLink = (item) => {
    const Icon = item.icon;
    const [path, itemHash] = item.to.split("#");
    const active = itemHash
      ? pathname === path && hash === `#${itemHash}`
      : isActive(pathname, path) && !(path === "/profile" && hash === "#settings");
    const needsAuth = AUTH_ONLY.some((p) => item.to.startsWith(p));
    const to = needsAuth && !isUserLoggedIn ? "/login" : item.to;

    return (
      <li key={item.to}>
        <Link
          to={to}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          className="nav-link"
        >
          <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
          <span className="flex-1 truncate">{item.label}</span>
        </Link>
      </li>
    );
  };

  return (
    <aside className="flex flex-col h-full w-[var(--sidebar-width)] shrink-0 bg-cotton px-3 py-5">
      <Link
        to="/"
        className="flex items-center gap-2.5 px-2 py-1 rounded-input focus-visible:outline-offset-2"
        onClick={onNavigate}
        aria-label="AspirantPulse home"
      >
        <img src={brandAssets.logoIcon} alt="" width="32" height="32" className="w-8 h-8 shrink-0" />
        <span className="text-lg font-semibold text-ink tracking-tight">
          Aspirant<span className="text-accent">Pulse</span>
        </span>
      </Link>

      <nav className="mt-7 flex-1 overflow-y-auto soft-scrollbar" aria-label="Main">
        <p className="mb-1.5 px-3 text-xs font-medium text-muted">Browse</p>
        <ul className="space-y-0.5">{NAV.map(renderLink)}</ul>
        <p className="mt-6 mb-1.5 px-3 text-xs font-medium text-muted">Your workspace</p>
        <ul className="space-y-0.5">{PERSONAL.map(renderLink)}</ul>
      </nav>

      <div className="mt-4 px-1 space-y-3">
        <div className="sm:hidden px-2">
          <LanguageSwitcher />
        </div>
        {!isUserLoggedIn && (
          <div className="rounded-card border border-rule bg-paper px-3 py-3">
            <p className="text-sm font-medium text-ink">Get a personal exam list</p>
            <p className="text-xs text-muted mt-1 leading-relaxed">
              Sign up to match exams to your education and eligibility.
            </p>
            <Link to="/signup" onClick={onNavigate} className="btn btn--ink w-full mt-3">
              Sign up
            </Link>
          </div>
        )}
        <p className="px-2 text-xs text-muted leading-relaxed">
          An aggregator, not a government portal. Verify every date on the official site.
        </p>
      </div>
    </aside>
  );
};

export default AppSidebar;
