import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { UserContext } from './UserContext';
import {
  getFavoriteSchemes,
  saveFavoriteSchemes,
  removeFavoriteSchemes,
} from '../services/schemes/schemeService';

export const normalizeSchemeId = (id) => {
  if (!id) return '';
  if (typeof id === 'string') return id;
  if (typeof id === 'object' && id._id) return String(id._id);
  if (typeof id === 'object' && id.$oid) return String(id.$oid);
  return String(id);
};

const FavoritesContext = createContext(null);

export const FavoritesProvider = ({ children }) => {
  const { isUserLoggedIn } = useContext(UserContext);
  const navigate = useNavigate();
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [pendingIds, setPendingIds] = useState(new Set());

  const loadFavorites = useCallback(async () => {
    if (!isUserLoggedIn) {
      setFavoriteIds(new Set());
      return;
    }

    setLoading(true);
    try {
      const favorites = await getFavoriteSchemes();
      const ids = (Array.isArray(favorites) ? favorites : []).map(normalizeSchemeId).filter(Boolean);
      setFavoriteIds(new Set(ids));
    } catch (err) {
      console.error('Failed to load favorites:', err);
      setFavoriteIds(new Set());
    } finally {
      setLoading(false);
    }
  }, [isUserLoggedIn]);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const isFavorite = useCallback(
    (schemeId) => favoriteIds.has(normalizeSchemeId(schemeId)),
    [favoriteIds]
  );

  const isPending = useCallback(
    (schemeId) => pendingIds.has(normalizeSchemeId(schemeId)),
    [pendingIds]
  );

  const toggleFavorite = useCallback(
    async (schemeId) => {
      const id = normalizeSchemeId(schemeId);
      if (!id) {
        toast.error('Cannot save this scheme');
        return { ok: false };
      }

      if (pendingIds.has(id)) return { ok: false };

      if (!isUserLoggedIn) {
        toast.error('Please log in to save schemes');
        navigate('/login');
        return { ok: false };
      }

      const wasSaved = favoriteIds.has(id);

      setPendingIds((prev) => new Set(prev).add(id));
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (wasSaved) next.delete(id);
        else next.add(id);
        return next;
      });

      try {
        if (wasSaved) {
          await removeFavoriteSchemes(id);
          toast.success('Removed from saved schemes');
        } else {
          await saveFavoriteSchemes(id);
          toast.success('Scheme saved');
        }
        return { ok: true, saved: !wasSaved };
      } catch (err) {
        console.error('Error updating favorite:', err);
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          if (wasSaved) next.add(id);
          else next.delete(id);
          return next;
        });

        const message = err?.response?.data?.message;
        if (err?.response?.status === 403) {
          toast.error('Session expired. Please log in again.');
          navigate('/login');
        } else {
          toast.error(message || 'Could not update saved schemes');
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
    [favoriteIds, isUserLoggedIn, navigate, pendingIds]
  );

  const value = useMemo(
    () => ({
      favoriteIds,
      loading,
      isFavorite,
      isPending,
      toggleFavorite,
      reloadFavorites: loadFavorites,
    }),
    [favoriteIds, loading, isFavorite, isPending, toggleFavorite, loadFavorites]
  );

  return (
    <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
  );
};

export const useFavorites = () => {
  const ctx = useContext(FavoritesContext);
  if (!ctx) {
    throw new Error('useFavorites must be used within FavoritesProvider');
  }
  return ctx;
};

export const useFavoriteScheme = (schemeId, { onSavedChange } = {}) => {
  const { isFavorite, isPending, toggleFavorite } = useFavorites();
  const id = normalizeSchemeId(schemeId);

  const toggleSave = useCallback(
    async (event) => {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      const result = await toggleFavorite(id);
      if (result?.ok && onSavedChange) {
        onSavedChange(result.saved);
      }
    },
    [id, toggleFavorite, onSavedChange]
  );

  return {
    isSaved: isFavorite(id),
    isSaving: isPending(id),
    toggleSave,
  };
};
