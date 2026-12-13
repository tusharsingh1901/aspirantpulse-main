import Schemev2 from '../models/schemev2.model.js';

export const SUPPORTED_CONTENT_LOCALES = ['en', 'hi'];
export const DEFAULT_CONTENT_LOCALE = 'en';

const CONTENT_FIELDS = [
  'schemeName',
  'schemeShortTitle',
  'detailedDescription_md',
  'eligibilityDescription_md',
  'benefits',
  'applicationProcess',
  'faqs',
  'documents_required',
];

/**
 * Build a translation-shaped object from legacy root fields on a scheme doc.
 */
export function contentFromRoot(scheme) {
  return {
    language_code: DEFAULT_CONTENT_LOCALE,
    schemeName: scheme.schemeName || scheme.scheme_name || '',
    schemeShortTitle: scheme.schemeShortTitle || '',
    detailedDescription_md: scheme.detailedDescription_md || '',
    eligibilityDescription_md: scheme.eligibilityDescription_md || '',
    benefits: Array.isArray(scheme.benefits) ? scheme.benefits : [],
    applicationProcess: Array.isArray(scheme.applicationProcess)
      ? scheme.applicationProcess
      : [],
    faqs: Array.isArray(scheme.faqs) ? scheme.faqs : [],
    documents_required: Array.isArray(scheme.documents_required)
      ? scheme.documents_required
      : [],
    is_machine_translated: false,
    is_reviewed: true,
    reviewed_by: 'legacy-root',
    reviewed_at: scheme.updatedAt || scheme.createdAt || null,
  };
}

function pickTranslation(translations, languageCode) {
  if (!Array.isArray(translations)) return null;
  return (
    translations.find(
      (row) => (row.language_code || '').toLowerCase() === languageCode
    ) || null
  );
}

function hasUsableContent(row) {
  if (!row) return false;
  return Boolean(
    (row.schemeName && row.schemeName.trim()) ||
      (row.detailedDescription_md && row.detailedDescription_md.trim()) ||
      (row.eligibilityDescription_md && row.eligibilityDescription_md.trim())
  );
}

/**
 * Resolve scheme content for a locale with English fallback.
 *
 * @param {string} schemeId
 * @param {string} locale - 'en' | 'hi' (others fall back to en)
 * @param {object} [options]
 * @param {boolean} [options.requireReviewed=false] - if true, unreviewed rows are skipped
 * @param {object} [options.schemeDoc] - pass an already-loaded lean scheme to avoid a second query
 * @returns {Promise<{
 *   scheme: object,
 *   content: object,
 *   requestedLocale: string,
 *   servedLocale: string,
 *   isFallback: boolean,
 *   isReviewed: boolean,
 * }>}
 */
export async function getSchemeContent(schemeId, locale, options = {}) {
  const { requireReviewed = false, schemeDoc = null } = options;
  const requestedLocale = SUPPORTED_CONTENT_LOCALES.includes(locale)
    ? locale
    : DEFAULT_CONTENT_LOCALE;

  const scheme =
    schemeDoc ||
    (await Schemev2.findById(schemeId).lean());

  if (!scheme) {
    const err = new Error('Scheme not found');
    err.statusCode = 404;
    throw err;
  }

  const translations = scheme.translations || [];
  const rootEnglish = contentFromRoot(scheme);

  const tryLocales = [requestedLocale];
  if (requestedLocale !== DEFAULT_CONTENT_LOCALE) {
    tryLocales.push(DEFAULT_CONTENT_LOCALE);
  }

  let served = null;
  let servedLocale = DEFAULT_CONTENT_LOCALE;

  for (const code of tryLocales) {
    const row = pickTranslation(translations, code);
    if (!row || !hasUsableContent(row)) continue;
    if (requireReviewed && !row.is_reviewed) continue;

    served = row;
    servedLocale = code;
    break;
  }

  // Legacy fallback: root fields as English when translations[] not migrated yet
  if (!served) {
    served = rootEnglish;
    servedLocale = DEFAULT_CONTENT_LOCALE;
  }

  const content = {};
  for (const field of CONTENT_FIELDS) {
    content[field] =
      served[field] !== undefined && served[field] !== null
        ? served[field]
        : rootEnglish[field];
  }

  return {
    scheme,
    content,
    requestedLocale,
    servedLocale,
    isFallback: servedLocale !== requestedLocale,
    isReviewed: Boolean(served.is_reviewed),
  };
}

/**
 * Merge resolved content onto a scheme document for API responses.
 * Keeps language-neutral fields; overlays localized content fields.
 */
export function applyContentToScheme(scheme, content, meta = {}) {
  return {
    ...scheme,
    ...content,
    localeMeta: {
      requestedLocale: meta.requestedLocale,
      servedLocale: meta.servedLocale,
      isFallback: meta.isFallback,
      isReviewed: meta.isReviewed,
    },
  };
}

/**
 * Localize an already-loaded lean scheme document (no extra DB fetch).
 */
export async function localizeSchemeDoc(schemeDoc, locale, options = {}) {
  const {
    content,
    requestedLocale,
    servedLocale,
    isFallback,
    isReviewed,
    scheme,
  } = await getSchemeContent(schemeDoc._id, locale, {
    ...options,
    schemeDoc,
  });

  return applyContentToScheme(scheme, content, {
    requestedLocale,
    servedLocale,
    isFallback,
    isReviewed,
  });
}

export async function localizeSchemeDocs(docs, locale, options = {}) {
  return Promise.all(
    (docs || []).map((doc) => localizeSchemeDoc(doc, locale, options))
  );
}
