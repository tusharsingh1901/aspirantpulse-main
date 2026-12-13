import { Bell, BellRing, Loader2 } from "lucide-react";
import { useFollowedExam } from "../../../context/FollowsContext";

const FollowToggle = ({ examId, onSavedChange, className = "" }) => {
  const { isSaved, isSaving, toggleSave } = useFollowedExam(examId, { onSavedChange });

  if (!examId) return null;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleSave();
      }}
      disabled={isSaving}
      aria-busy={isSaving || undefined}
      aria-label={isSaved ? "Unfollow exam" : "Follow exam"}
      aria-pressed={isSaved}
      className={`btn-pill-sm ${
        isSaved ? "btn-pill-sm-follow-active" : "btn-pill-sm-follow-idle"
      } ${className}`}
    >
      {isSaving ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden />
      ) : isSaved ? (
        <BellRing className="w-3.5 h-3.5" aria-hidden />
      ) : (
        <Bell className="w-3.5 h-3.5" aria-hidden />
      )}
      <span>{isSaved ? "Following" : "Follow"}</span>
    </button>
  );
};

export default FollowToggle;
