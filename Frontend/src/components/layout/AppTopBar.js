import { useContext } from "react";
import { Link } from "react-router-dom";
import { Bell, Menu } from "lucide-react";
import { UserContext } from "../../context/UserContext";
import { brandAssets } from "../../utils/brandAssets";
import LanguageSwitcher from "../common/languageSwitcher/LanguageSwitcher";
import GlobalSearch from "./GlobalSearch";
import ProfileMenu from "./ProfileMenu";

const AppTopBar = ({ onOpenMenu }) => {
  const { isUserLoggedIn } = useContext(UserContext);

  return (
    <header className="sticky top-0 z-[var(--z-sticky-nav)] shrink-0 h-[var(--topbar-height)] px-4 lg:px-6 border-b border-rule bg-cotton flex items-center gap-3">
      <button type="button" className="icon-btn lg:hidden" onClick={onOpenMenu} aria-label="Open menu">
        <Menu className="w-5 h-5" aria-hidden />
      </button>
      <Link to="/" className="lg:hidden shrink-0" aria-label="AspirantPulse home">
        <img src={brandAssets.logoIcon} alt="" width="28" height="28" className="w-7 h-7" />
      </Link>

      <div className="flex-1 max-w-xl hidden sm:block">
        <GlobalSearch wide />
      </div>
      <div className="sm:hidden flex-1 flex justify-end">
        <GlobalSearch compact />
      </div>

      <div className="flex items-center gap-2 shrink-0 sm:ml-auto">
        <LanguageSwitcher className="hidden sm:inline-flex" />
        {isUserLoggedIn && (
          <Link to="/alerts" className="icon-btn" aria-label="Notifications">
            <Bell className="w-[18px] h-[18px]" aria-hidden />
          </Link>
        )}

        {isUserLoggedIn ? (
          <ProfileMenu showName />
        ) : (
          <div className="flex items-center gap-2">
            <Link to="/login" className="btn btn--ghost">
              Log in
            </Link>
            <Link to="/signup" className="btn btn--ink">
              Sign up
            </Link>
          </div>
        )}
      </div>
    </header>
  );
};

export default AppTopBar;
