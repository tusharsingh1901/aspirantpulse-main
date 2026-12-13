import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import enCommon from '../locales/en/common.json';
import hiCommon from '../locales/hi/common.json';

export const SUPPORTED_LOCALES = ['en', 'hi'];
export const DEFAULT_LOCALE = 'en';
export const LOCALE_STORAGE_KEY = 'sahaj_locale';

const HINDI_FONT_ID = 'sahaj-noto-devanagari';
const HINDI_FONT_HREF =
  'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700;800&display=swap';

function applyDocumentLocale(locale) {
  document.documentElement.lang = locale === 'hi' ? 'hi' : 'en';
  document.documentElement.dataset.locale = locale;

  if (locale === 'hi') {
    if (!document.getElementById(HINDI_FONT_ID)) {
      const link = document.createElement('link');
      link.id = HINDI_FONT_ID;
      link.rel = 'stylesheet';
      link.href = HINDI_FONT_HREF;
      document.head.appendChild(link);
    }
    document.body.classList.add('locale-hi');
  } else {
    document.body.classList.remove('locale-hi');
  }
}

function detectInitialLocale() {
  // English is always the default. Only use Hindi if the user explicitly chose it.
  const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
  if (stored === 'hi') return 'hi';
  return DEFAULT_LOCALE;
}

const initialLocale = detectInitialLocale();

i18n.use(initReactI18next).init({
  resources: {
    en: { common: enCommon },
    hi: { common: hiCommon },
  },
  lng: initialLocale,
  fallbackLng: DEFAULT_LOCALE,
  defaultNS: 'common',
  ns: ['common'],
  interpolation: {
    escapeValue: false,
  },
});

applyDocumentLocale(i18n.language);

i18n.on('languageChanged', (locale) => {
  localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  applyDocumentLocale(locale);
});

export default i18n;
