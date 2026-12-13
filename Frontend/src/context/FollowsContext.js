import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { UserContext } from "./UserContext";
import {
  getFollowedExams,
  followExam,
  unfollowExam,
} from "../services/exams/examService";
import { isLocalExamId, readLocalFollows, toggleLocalFollow } from "../utils/localExam";

export const normalizeExamId = (id) => {
  if (!id) return "";
  if (typeof id === "string") return id;
  if (typeof id === "object" && id._id) return String(id._id);
  if (typeof id === "object" && id.$oid) return String(id.$oid);
  return String(id);
};

export const normalizeSchemeId = normalizeExamId;

const FollowsContext = createContext(null);

export const FollowsProvider = ({ children }) => {
  const { isUserLoggedIn } = useContext(UserContext);
  const navigate = useNavigate();
  const [followedIds, setFollowedIds] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [pendingIds, setPendingIds] = useState(new Set());

  const loadFollows = useCallback(async () => {
    if (!isUserLoggedIn) {
      setFollowedIds(new Set());
      return;
    }

    setLoading(true);
    try {
      const follows = await getFollowedExams();
      const ids = (Array.isArray(follows) ? follows : []).map(normalizeExamId).filter(Boolean);
      setFollowedIds(new Set([...ids, ...readLocalFollows()]));
    } catch (err) {
      console.error("Failed to load followed exams:", err);
      setFollowedIds(new Set(readLocalFollows()));
    } finally {
      setLoading(false);
    }
  }, [isUserLoggedIn]);

  useEffect(() => {
    loadFollows();
  }, [loadFollows]);

  const isFollowed = useCallback(
    (examId) => followedIds.has(normalizeExamId(examId)),
    [followedIds]
  );

  const isPending = useCallback(
    (examId) => pendingIds.has(normalizeExamId(examId)),
    [pendingIds]
  );

  const toggleFollow = useCallback(
    async (examId) => {
      const id = normalizeExamId(examId);
      if (!id) {
        toast.error("Cannot follow this exam");
        return { ok: false };
      }

      if (pendingIds.has(id)) return { ok: false };

      if (!isUserLoggedIn) {
        toast.error("Please log in to follow exams");
        navigate("/login");
        return { ok: false };
      }

      const wasFollowed = followedIds.has(id);

      setPendingIds((prev) => new Set(prev).add(id));
      setFollowedIds((prev) => {
        const next = new Set(prev);
        if (wasFollowed) next.delete(id);
        else next.add(id);
        return next;
      });

      try {
        if (isLocalExamId(id)) {
          toggleLocalFollow(id, wasFollowed);
          toast.success(wasFollowed ? "Unfollowed exam" : "You will get alerts for this exam");
          return { ok: true, saved: !wasFollowed };
        }
        if (wasFollowed) {
          await unfollowExam(id);
          toast.success("Unfollowed exam");
        } else {
          await followExam(id);
          toast.success("You will get alerts for this exam");
        }
        return { ok: true, saved: !wasFollowed };
      } catch (err) {
        setFollowedIds((prev) => {
          const next = new Set(prev);
          if (wasFollowed) next.add(id);
          else next.delete(id);
          return next;
        });

        const message = err?.response?.data?.message;
        if (err?.response?.status === 403) {
          toast.error("Session expired. Please log in again.");
          navigate("/login");
        } else {
          toast.error(message || "Could not update followed exams");
        }
        return { ok: false };
      } finally {
        setPendingIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }
    },
    [followedIds, isUserLoggedIn, navigate, pendingIds]
  );

  const value = useMemo(
    () => ({
      followedIds,
      favoriteIds: followedIds,
      loading,
      isFollowed,
      isFavorite: isFollowed,
      isPending,
      toggleFollow,
      toggleFavorite: toggleFollow,
      reloadFollows: loadFollows,
      reloadFavorites: loadFollows,
    }),
    [followedIds, loading, isFollowed, isPending, toggleFollow, loadFollows]
  );

  return (
    <FollowsContext.Provider value={value}>{children}</FollowsContext.Provider>
  );
};

export const FavoritesProvider = FollowsProvider;

export const useFollows = () => {
  const ctx = useContext(FollowsContext);
  if (!ctx) {
    throw new Error("useFollows must be used within FollowsProvider");
  }
  return ctx;
};

export const useFavorites = useFollows;

export const useFollowedExam = (examId, { onSavedChange } = {}) => {
  const { isFollowed, isPending, toggleFollow } = useFollows();
  const id = normalizeExamId(examId);

  const toggleSave = useCallback(
    async (event) => {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      const result = await toggleFollow(id);
      if (result?.ok && onSavedChange) {
        onSavedChange(result.saved);
      }
    },
    [id, toggleFollow, onSavedChange]
  );

  return {
    isSaved: isFollowed(id),
    isSaving: isPending(id),
    toggleSave,
  };
};

export const useFavoriteScheme = useFollowedExam;
