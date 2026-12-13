import Schemev2 from '../models/schemev2.model.js';
import { contentFromRoot } from '../services/schemeContent.service.js';
import {
  translateSchemeToHindi,
  translateSchemeFieldToHindi,
} from '../services/schemeTranslation.service.js';

const CONTENT_KEYS = [
  'schemeName',
  'schemeShortTitle',
  'detailedDescription_md',
  'eligibilityDescription_md',
  'benefits',
  'applicationProcess',
  'faqs',
  'documents_required',
];

function getEnglishRow(scheme) {
  const en = (scheme.translations || []).find((t) => t.language_code === 'en');
  return en || contentFromRoot(scheme);
}

function getHindiRow(scheme) {
  return (scheme.translations || []).find((t) => t.language_code === 'hi') || null;
}

function toReviewItem(scheme) {
  const en = getEnglishRow(scheme);
  const hi = getHindiRow(scheme);
  return {
    _id: scheme._id,
    updatedAt: scheme.updatedAt,
    createdAt: scheme.createdAt,
    english: {
      schemeName: en.schemeName,
      schemeShortTitle: en.schemeShortTitle,
      detailedDescription_md: en.detailedDescription_md,
      eligibilityDescription_md: en.eligibilityDescription_md,
      benefits: en.benefits,
      applicationProcess: en.applicationProcess,
      faqs: en.faqs,
      documents_required: en.documents_required,
    },
    hindi: hi
      ? {
          schemeName: hi.schemeName,
          schemeShortTitle: hi.schemeShortTitle,
          detailedDescription_md: hi.detailedDescription_md,
          eligibilityDescription_md: hi.eligibilityDescription_md,
          benefits: hi.benefits,
          applicationProcess: hi.applicationProcess,
          faqs: hi.faqs,
          documents_required: hi.documents_required,
          is_machine_translated: hi.is_machine_translated,
          is_reviewed: hi.is_reviewed,
          reviewed_by: hi.reviewed_by,
          reviewed_at: hi.reviewed_at,
          updatedAt: hi.updatedAt,
        }
      : null,
  };
}

/** GET /translations/stats */
export const getTranslationStats = async (req, res) => {
  try {
    const [pending, reviewed, withHindi] = await Promise.all([
      Schemev2.countDocuments({
        translations: {
          $elemMatch: { language_code: 'hi', is_reviewed: false },
        },
      }),
      Schemev2.countDocuments({
        translations: {
          $elemMatch: { language_code: 'hi', is_reviewed: true },
        },
      }),
      Schemev2.countDocuments({
        translations: { $elemMatch: { language_code: 'hi' } },
      }),
    ]);

    res.status(200).json({ pending, reviewed, withHindi });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * GET /translations?status=pending|reviewed|all&page=1&limit=20
 */
export const listTranslations = async (req, res) => {
  try {
    const status = (req.query.status || 'pending').toLowerCase();
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit || '20', 10)));

    let match;
    if (status === 'reviewed') {
      match = {
        translations: {
          $elemMatch: { language_code: 'hi', is_reviewed: true },
        },
      };
    } else if (status === 'all') {
      match = {
        translations: { $elemMatch: { language_code: 'hi' } },
      };
    } else {
      match = {
        translations: {
          $elemMatch: { language_code: 'hi', is_reviewed: false },
        },
      };
    }

    const total = await Schemev2.countDocuments(match);
    const docs = await Schemev2.find(match)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.status(200).json({
      status,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
      items: docs.map(toReviewItem),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/** GET /translations/:id */
export const getTranslationById = async (req, res) => {
  try {
    const scheme = await Schemev2.findById(req.params.id).lean();
    if (!scheme) return res.status(404).json({ message: 'Scheme not found' });
    res.status(200).json(toReviewItem(scheme));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * PUT /translations/:id
 * Body: { fields: { schemeName, ... }, markReviewed?: boolean }
 */
export const updateHindiTranslation = async (req, res) => {
  try {
    const scheme = await Schemev2.findById(req.params.id);
    if (!scheme) return res.status(404).json({ message: 'Scheme not found' });

    const fields = req.body?.fields || {};
    const markReviewed = Boolean(req.body?.markReviewed);

    let hiIdx = (scheme.translations || []).findIndex(
      (t) => t.language_code === 'hi'
    );
    if (hiIdx < 0) {
      scheme.translations.push({
        language_code: 'hi',
        is_machine_translated: false,
        is_reviewed: false,
      });
      hiIdx = scheme.translations.length - 1;
    }

    const hi = scheme.translations[hiIdx].toObject
      ? scheme.translations[hiIdx].toObject()
      : { ...scheme.translations[hiIdx] };

    for (const key of CONTENT_KEYS) {
      if (fields[key] !== undefined) {
        hi[key] = fields[key];
      }
    }

    hi.language_code = 'hi';
    // Manual edit → no longer pure machine draft
    if (Object.keys(fields).length > 0) {
      hi.is_machine_translated = false;
    }

    if (markReviewed) {
      hi.is_reviewed = true;
      hi.reviewed_by = req.user?.email || req.user?.name || String(req.user?._id);
      hi.reviewed_at = new Date();
    }

    scheme.translations[hiIdx] = hi;
    scheme.markModified('translations');
    await scheme.save();

    res.status(200).json(toReviewItem(scheme.toObject()));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/** POST /translations/:id/review */
export const markTranslationReviewed = async (req, res) => {
  try {
    const scheme = await Schemev2.findById(req.params.id);
    if (!scheme) return res.status(404).json({ message: 'Scheme not found' });

    const hiIdx = (scheme.translations || []).findIndex(
      (t) => t.language_code === 'hi'
    );
    if (hiIdx < 0) {
      return res.status(400).json({ message: 'No Hindi translation to review' });
    }

    scheme.translations[hiIdx].is_reviewed = true;
    scheme.translations[hiIdx].reviewed_by =
      req.user?.email || req.user?.name || String(req.user?._id);
    scheme.translations[hiIdx].reviewed_at = new Date();
    scheme.markModified('translations');
    await scheme.save();

    res.status(200).json(toReviewItem(scheme.toObject()));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * POST /translations/:id/retranslate
 * Body: { field?: string, force?: boolean }
 * - no field → full scheme retranslate
 * - field set → single-field retranslate
 */
export const retranslateHindi = async (req, res) => {
  try {
    const { field } = req.body || {};
    const force = req.body?.force !== false;

    if (field) {
      if (!CONTENT_KEYS.includes(field)) {
        return res.status(400).json({ message: `Invalid field: ${field}` });
      }
      const result = await translateSchemeFieldToHindi(req.params.id, field);
      const scheme = await Schemev2.findById(req.params.id).lean();
      return res.status(200).json({ result, item: toReviewItem(scheme) });
    }

    const result = await translateSchemeToHindi(req.params.id, { force });
    const scheme = await Schemev2.findById(req.params.id).lean();
    res.status(200).json({ result, item: toReviewItem(scheme) });
  } catch (error) {
    const status = error.statusCode || 500;
    res.status(status).json({ message: error.message });
  }
};
