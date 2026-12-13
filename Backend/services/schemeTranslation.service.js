import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import Schemev2 from '../models/schemev2.model.js';
import { contentFromRoot } from './schemeContent.service.js';
import { generateGeminiText } from './geminiClient.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GLOSSARY_PATH = path.resolve(__dirname, '../../glossary.json');

const TRANSLATABLE_FIELDS = [
  'schemeName',
  'schemeShortTitle',
  'detailedDescription_md',
  'eligibilityDescription_md',
  'benefits',
  'applicationProcess',
  'faqs',
  'documents_required',
];

function loadGlossary() {
  try {
    const raw = fs.readFileSync(GLOSSARY_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.warn('Could not load glossary.json:', err.message);
    return {};
  }
}

function formatGlossaryTable(glossary) {
  return Object.entries(glossary)
    .map(([en, hi]) => `- "${en}" → "${hi}"`)
    .join('\n');
}

function getEnglishSource(scheme) {
  const fromTranslations = Array.isArray(scheme.translations)
    ? scheme.translations.find((t) => t.language_code === 'en')
    : null;
  if (fromTranslations?.schemeName) return fromTranslations;
  return contentFromRoot(scheme);
}

function extractJsonObject(text) {
  if (!text) throw new Error('Empty model response');
  let cleaned = text.trim();
  // Strip markdown fences if present
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) cleaned = fence[1].trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('No JSON object found in model response');
  }
  return JSON.parse(cleaned.slice(start, end + 1));
}

async function ensureEnglishTranslation(schemeId) {
  const scheme = await Schemev2.findById(schemeId);
  if (!scheme) {
    const err = new Error(`Scheme not found: ${schemeId}`);
    err.statusCode = 404;
    throw err;
  }

  const hasEn = (scheme.translations || []).some((t) => t.language_code === 'en');
  if (!hasEn) {
    scheme.translations.push(contentFromRoot(scheme.toObject()));
    await scheme.save();
  }
  return scheme;
}

/**
 * Translate one scheme's English content to Hindi via Gemini + glossary.
 * Writes/updates translations[] hi row with is_machine_translated=true, is_reviewed=false.
 */
export async function translateSchemeToHindi(schemeId, options = {}) {
  const { force = false } = options;

  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY.includes('dummy')) {
    throw new Error(
      'GEMINI_API_KEY is missing or still a dummy value. Set a real key in Backend/.env'
    );
  }

  await ensureEnglishTranslation(schemeId);
  const scheme = await Schemev2.findById(schemeId).lean();
  const english = getEnglishSource(scheme);

  const existingHi = (scheme.translations || []).find((t) => t.language_code === 'hi');
  if (existingHi?.is_reviewed && !force) {
    return {
      skipped: true,
      reason: 'Hindi already reviewed; pass force=true to overwrite',
      schemeId,
    };
  }

  const glossary = loadGlossary();
  const glossaryTable = formatGlossaryTable(glossary);

  const payload = {
    schemeName: english.schemeName || '',
    schemeShortTitle: english.schemeShortTitle || '',
    detailedDescription_md: english.detailedDescription_md || '',
    eligibilityDescription_md: english.eligibilityDescription_md || '',
    benefits: english.benefits || [],
    applicationProcess: english.applicationProcess || [],
    faqs: english.faqs || [],
    documents_required: english.documents_required || [],
  };

  const systemRules = `You are translating official Indian government scheme content from English to Hindi.
Rules:
- Use formal, respectful Hindi appropriate for official government communication (राजभाषा style), not colloquial Hindi.
- You MUST use these exact translations for the following terms wherever they appear:
${glossaryTable}
- Do NOT translate proper nouns, scheme names that are official brands/acronyms, ministry short names, or acronyms (e.g., PM-KISAN, PAN, Aadhaar, PMAY) — keep them in English/Roman script or standard transliteration already used in India.
- Preserve numbers, dates, and monetary amounts exactly as given (do not convert numeral systems).
- For array/object fields (benefits, applicationProcess, faqs, documents_required), keep the SAME JSON structure; only translate human-readable string values.
- Return ONLY valid JSON with keys: schemeName, schemeShortTitle, detailedDescription_md, eligibilityDescription_md, benefits, applicationProcess, faqs, documents_required.
- No preamble, no markdown fences.`;

  const userPrompt = `${systemRules}

English source JSON:
${JSON.stringify(payload)}`;

  const rawText = await generateGeminiText(userPrompt);
  const translated = extractJsonObject(rawText);

  for (const key of TRANSLATABLE_FIELDS) {
    if (translated[key] === undefined) {
      throw new Error(`Malformed translation JSON: missing key "${key}"`);
    }
  }

  const hiRow = {
    language_code: 'hi',
    schemeName: translated.schemeName,
    schemeShortTitle: translated.schemeShortTitle,
    detailedDescription_md: translated.detailedDescription_md,
    eligibilityDescription_md: translated.eligibilityDescription_md,
    benefits: translated.benefits,
    applicationProcess: translated.applicationProcess,
    faqs: translated.faqs,
    documents_required: translated.documents_required,
    is_machine_translated: true,
    is_reviewed: false,
    reviewed_by: null,
    reviewed_at: null,
  };

  const updated = await Schemev2.findById(schemeId);
  const idx = (updated.translations || []).findIndex((t) => t.language_code === 'hi');
  if (idx >= 0) {
    updated.translations[idx] = hiRow;
  } else {
    updated.translations.push(hiRow);
  }
  await updated.save();

  return {
    skipped: false,
    schemeId,
    schemeName: english.schemeName,
    hindiTitle: hiRow.schemeName,
    is_reviewed: false,
    is_machine_translated: true,
  };
}

/**
 * Re-translate a single content field to Hindi and merge into the hi row.
 */
export async function translateSchemeFieldToHindi(schemeId, field) {
  if (!TRANSLATABLE_FIELDS.includes(field)) {
    throw new Error(`Unsupported field: ${field}`);
  }
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY.includes('dummy')) {
    throw new Error(
      'GEMINI_API_KEY is missing or still a dummy value. Set a real key in Backend/.env'
    );
  }

  await ensureEnglishTranslation(schemeId);
  const scheme = await Schemev2.findById(schemeId).lean();
  const english = getEnglishSource(scheme);
  const glossary = loadGlossary();
  const glossaryTable = formatGlossaryTable(glossary);

  const prompt = `You are translating ONE field of official Indian government scheme content from English to Hindi.
Rules:
- Use formal राजभाषा-style Hindi.
- Use these exact glossary translations when terms appear:
${glossaryTable}
- Keep proper nouns / acronyms (PM-KISAN, Aadhaar, etc.) in Roman script.
- Preserve numbers, dates, amounts.
- If the value is JSON (array/object), keep the same structure and only translate string leaves.
- Return ONLY valid JSON: { "${field}": <translated value> }
- No markdown fences.

English field "${field}":
${JSON.stringify(english[field] ?? '')}`;

  const rawText = await generateGeminiText(prompt);
  const parsed = extractJsonObject(rawText);
  if (parsed[field] === undefined) {
    throw new Error(`Malformed field translation: missing "${field}"`);
  }

  const updated = await Schemev2.findById(schemeId);
  let idx = (updated.translations || []).findIndex((t) => t.language_code === 'hi');
  if (idx < 0) {
    updated.translations.push({
      language_code: 'hi',
      ...Object.fromEntries(TRANSLATABLE_FIELDS.map((k) => [k, english[k]])),
      is_machine_translated: true,
      is_reviewed: false,
    });
    idx = updated.translations.length - 1;
  }

  updated.translations[idx][field] = parsed[field];
  updated.translations[idx].is_machine_translated = true;
  updated.translations[idx].is_reviewed = false;
  updated.translations[idx].reviewed_by = null;
  updated.translations[idx].reviewed_at = null;
  updated.markModified('translations');
  await updated.save();

  return {
    schemeId,
    field,
    value: parsed[field],
    is_reviewed: false,
  };
}

/**
 * Fire-and-forget wrapper for admin save flows. Never throws to the caller.
 */
export function triggerHindiDraft(schemeId, options = {}) {
  setImmediate(() => {
    translateSchemeToHindi(schemeId, options).catch((err) => {
      console.error(
        `[translate] Background Hindi draft failed for ${schemeId}:`,
        err.message || err
      );
    });
  });
}

export async function listSchemesMissingHindi({ limit = 0 } = {}) {
  const query = {
    translations: {
      $not: { $elemMatch: { language_code: 'hi' } },
    },
  };
  let q = Schemev2.find(query).select('_id schemeName').lean();
  if (limit > 0) q = q.limit(limit);
  return q;
}
