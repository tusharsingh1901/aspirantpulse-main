import i18n from '../i18n';

export function getAppLocale() {
  return (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];
}

/** BCP 47 tag for Intl APIs */
export function getIntlLocale(locale = getAppLocale()) {
  return locale === 'hi' ? 'hi-IN' : 'en-IN';
}

export function formatDate(dateString, options = {}) {
  if (!dateString) return null;
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(getIntlLocale(), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...options,
  }).format(date);
}

export function formatNumber(value, options = {}) {
  if (value === null || value === undefined || value === '') return '';
  return new Intl.NumberFormat(getIntlLocale(), options).format(Number(value));
}

export function formatCurrencyINR(value) {
  if (value === null || value === undefined || value === '') return '';
  return new Intl.NumberFormat(getIntlLocale(), {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value));
}
