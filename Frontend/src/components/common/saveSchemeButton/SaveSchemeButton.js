import { Bookmark, Loader2 } from 'lucide-react';
import { useFavoriteScheme } from '../../../context/FavoritesContext';

const SaveSchemeButton = ({
  schemeId,
  className = '',
  iconClassName = 'w-3.5 h-3.5',
  onSavedChange,
}) => {
  const { isSaved, isSaving, toggleSave } = useFavoriteScheme(schemeId, { onSavedChange });

  return (
    <button
      type="button"
      onClick={toggleSave}
      onMouseDown={(e) => e.stopPropagation()}
      disabled={isSaving}
      className={className}
      aria-label={isSaved ? 'Remove from saved schemes' : 'Save scheme'}
      aria-pressed={isSaved}
    >
      {isSaving ? (
        <Loader2 className={`${iconClassName} animate-spin text-primary`} />
      ) : (
        <Bookmark
          className={`${iconClassName} transition-colors ${
            isSaved ? 'fill-primary text-primary' : ''
          }`}
        />
      )}
    </button>
  );
};

export default SaveSchemeButton;
