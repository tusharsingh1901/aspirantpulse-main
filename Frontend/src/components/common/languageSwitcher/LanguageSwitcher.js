import { useTranslation } from 'react-i18next';

export const HEADER_CONTROL_PX = 32;

const LanguageSwitcher = ({ className = '' }) => {
  const { t, i18n } = useTranslation();
  const current = i18n.resolvedLanguage || i18n.language || 'en';

  const setLocale = (locale) => {
    if (locale !== current) {
      i18n.changeLanguage(locale);
    }
  };

  const btnBase =
    'h-full min-w-[2.25rem] px-2.5 rounded-pill text-sm font-medium leading-none inline-flex items-center justify-center transition-colors duration-micro focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_var(--color-focus)]';

  return (
    <div
      className={`inline-flex items-stretch gap-0.5 rounded-pill border border-muted bg-cotton p-0.5 shrink-0 ${className}`}
      style={{ height: HEADER_CONTROL_PX }}
      role="group"
      aria-label={t('language.label')}
    >
      <button
        type="button"
        onClick={() => setLocale('en')}
        className={`${btnBase} ${
          current.startsWith('en')
            ? 'bg-ink text-cotton'
            : 'text-ink-2 hover:bg-paper-2'
        }`}
        aria-pressed={current.startsWith('en')}
      >
        {t('language.en')}
      </button>
      <button
        type="button"
        onClick={() => setLocale('hi')}
        className={`${btnBase} ${
          current.startsWith('hi')
            ? 'bg-ink text-cotton'
            : 'text-ink-2 hover:bg-paper-2'
        }`}
        aria-pressed={current.startsWith('hi')}
      >
        {t('language.hi')}
      </button>
    </div>
  );
};

export default LanguageSwitcher;
