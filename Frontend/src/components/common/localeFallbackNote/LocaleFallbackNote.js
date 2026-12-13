import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';

/**
 * Shown when Hindi was requested but English content was served.
 */
const LocaleFallbackNote = ({ show }) => {
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState(false);

  if (!show || dismissed) return null;

  return (
    <div
      className="mb-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900"
      role="status"
    >
      <p className="flex-1 leading-relaxed">{t('locale.english_only_note')}</p>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="shrink-0 rounded-lg p-1 text-amber-700/80 hover:bg-amber-100 hover:text-amber-900"
        aria-label={t('locale.dismiss')}
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

export default LocaleFallbackNote;
