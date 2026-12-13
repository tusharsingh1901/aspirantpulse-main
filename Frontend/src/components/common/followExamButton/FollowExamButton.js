import { Bell, Loader2 } from "lucide-react";
import { useFollowedExam } from "../../../context/FollowsContext";

const FollowExamButton = ({
  examId,
  className = "",
  iconClassName = "w-3.5 h-3.5",
  onSavedChange,
}) => {
  const { isSaved, isSaving, toggleSave } = useFollowedExam(examId, { onSavedChange });

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleSave();
      }}
      onMouseDown={(e) => e.stopPropagation()}
      disabled={isSaving}
      className={className}
      aria-label={isSaved ? "Unfollow exam" : "Follow exam"}
      aria-pressed={isSaved}
    >
      {isSaving ? (
        <Loader2 className={`${iconClassName} animate-spin text-primary`} />
      ) : (
        <Bell
          className={`${iconClassName} transition-colors ${
            isSaved ? "fill-primary text-primary" : ""
          }`}
        />
      )}
    </button>
  );
};

export default FollowExamButton;
