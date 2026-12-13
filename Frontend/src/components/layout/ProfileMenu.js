import { useContext, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { UserContext } from "../../context/UserContext";
import userAuthenticatedAxiosInstance from "../../services/users/userAuthenticatedAxiosInstance";
import { clearAssistantSession } from "../../utils/assistantProfile";
import LanguageSwitcher from "../common/languageSwitcher/LanguageSwitcher";

const ProfileMenu = ({ showName = false }) => {
  const { userName, userEmail, isAdmin, setIsUserLoggedIn } = useContext(UserContext);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  const initial = (userName || userEmail || "A").charAt(0).toUpperCase();
  const firstName = userName?.split(" ")[0] || "Aspirant";

  useEffect(() => {
    const onClick = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const handleLogout = async () => {
    try {
      await userAuthenticatedAxiosInstance("/api/v1/users").post("/logout");
    } catch {
      // ignore network logout errors
    } finally {
      clearAssistantSession();
      localStorage.removeItem("accessToken");
      setIsUserLoggedIn(false);
      navigate("/");
    }
  };

  const items = [
    { to: "/profile", label: "My profile" },
    { to: "/assistant", label: "Eligibility profile" },
    { to: "/following", label: "My exams" },
    { to: "/applications", label: "My applications" },
    { to: "/profile#alerts", label: "Notification preferences" },
    { to: "/profile#settings", label: "Settings" },
    ...(isAdmin ? [{ to: "/admin/exams", label: "Admin" }] : []),
  ];

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={
          showName
            ? "flex items-center gap-2 h-10 pl-1 pr-2 rounded-input hover:bg-paper-3 active:bg-rule focus-visible:outline-offset-2"
            : "icon-btn"
        }
        aria-expanded={open}
        aria-label="Open profile menu"
      >
        <span className="w-8 h-8 rounded-full bg-board text-board-type text-xs font-semibold flex items-center justify-center shrink-0" aria-hidden>
          {initial}
        </span>
        {showName && (
          <>
            <span className="text-sm font-medium text-ink hidden sm:inline">{firstName}</span>
            <ChevronDown className="w-4 h-4 text-ink-muted hidden sm:inline" />
          </>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-56 rounded-card border border-rule bg-cotton py-2 z-[var(--z-dropdown)] shadow-float">
          <div className="px-3 pb-2 mb-1 border-b border-rule">
            <p className="text-sm font-medium text-ink truncate">{userName || "Aspirant"}</p>
            <p className="text-xs text-ink-muted truncate">{userEmail}</p>
          </div>
          {items.map((item) => (
            <Link
              key={`${item.to}-${item.label}`}
              to={item.to}
              onClick={() => setOpen(false)}
              className="row-link block px-3 py-2 text-sm text-ink-2"
            >
              {item.label}
            </Link>
          ))}
          <div className="px-3 py-2">
            <LanguageSwitcher />
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="row-link w-full text-left px-3 py-2 text-sm text-ink-2"
          >
            Log out
          </button>
        </div>
      )}
    </div>
  );
};

export default ProfileMenu;
