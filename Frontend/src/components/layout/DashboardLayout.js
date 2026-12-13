import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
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
      <div className="hidden lg:block shrink-0 w-[var(--sidebar-width)]">
        <div className="fixed inset-y-0 left-0 w-[var(--sidebar-width)] border-r border-rule">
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
          <div className="relative h-full w-[min(100%,280px)] shadow-float">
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
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 pb-20 lg:pb-0">
          <div className="w-full max-w-app mx-auto">{children}</div>
        </main>
        <MobileBottomNav />
      </div>
    </div>
  );
};

export default DashboardLayout;
