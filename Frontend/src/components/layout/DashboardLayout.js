import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { X } from "lucide-react";
import AppSidebar from "./AppSidebar";
import AppTopBar from "./AppTopBar";
import MobileBottomNav from "./MobileBottomNav";

const DashboardLayout = ({ children }) => {
  const { pathname } = useLocation();
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    if (!mobileNav) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setMobileNav(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileNav]);

  return (
    <div className="min-h-screen flex bg-paper">
      <a href="#main-content" className="skip-link">Skip to content</a>
      <div className="hidden lg:block shrink-0 w-[var(--sidebar-width)]">
        <div className="fixed inset-y-0 left-0 w-[var(--sidebar-width)] border-r border-rule bg-cotton">
          <AppSidebar />
        </div>
      </div>

      {mobileNav && (
        <div className="fixed inset-0 z-[var(--z-modal)] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            className="absolute inset-0 bg-board/40"
            aria-label="Close menu"
            onClick={() => setMobileNav(false)}
          />
          <div className="relative h-full w-[min(100%,280px)] bg-cotton shadow-float">
            <button
              type="button"
              className="icon-btn absolute top-4 right-3 z-[var(--z-raised)]"
              onClick={() => setMobileNav(false)}
              aria-label="Close"
            >
              <X className="w-4 h-4" aria-hidden />
            </button>
            <AppSidebar onNavigate={() => setMobileNav(false)} />
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <AppTopBar onOpenMenu={() => setMobileNav(true)} />
        <main id="main-content" className="app-main flex-1 min-w-0 px-4 sm:px-6 lg:px-8">
          <div key={pathname} className="page-stage w-full max-w-app mx-auto">{children}</div>
        </main>
        <footer className="app-footer px-4 sm:px-6 lg:px-8 py-2 lg:py-3 text-xs text-muted">
          <div className="w-full max-w-app mx-auto flex flex-wrap items-center justify-between gap-2 min-h-[32px]">
            <p className="hidden lg:block">AspirantPulse · Independent exam tracker, not a government portal.</p>
            <nav aria-label="Legal and support" className="flex w-full lg:w-auto flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-1 lg:gap-4">
              <Link to="/about" className="hover:text-ink transition-colors duration-short">About</Link>
              <Link to="/privacy" className="hover:text-ink transition-colors duration-short">Privacy Policy</Link>
              <Link to="/terms" className="hover:text-ink transition-colors duration-short">Terms</Link>
              <Link to="/disclaimer" className="hover:text-ink transition-colors duration-short">Disclaimer</Link>
              <Link to="/contact" className="hover:text-ink transition-colors duration-short">Contact</Link>
            </nav>
          </div>
        </footer>
        <MobileBottomNav />
      </div>
    </div>
  );
};

export default DashboardLayout;
