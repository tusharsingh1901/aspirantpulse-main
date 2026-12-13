import {
  translateSchemeToHindi,
  triggerHindiDraft,
} from '../services/schemeTranslation.service.js';

/**
 * POST /api/v2/schemes/translate-hindi/:id
 * Body: { async?: boolean, force?: boolean }
 * - async=true (default): fire-and-forget, returns 202
 * - async=false: waits for Gemini, returns result
 */
export const translateSchemeHindi = async (req, res) => {
  try {
    const { id } = req.params;
    const force = Boolean(req.body?.force || req.query?.force === 'true');
    const runAsync = req.body?.async !== false && req.query?.async !== 'false';

    if (runAsync) {
      triggerHindiDraft(id, { force });
      return res.status(202).json({
        message: 'Hindi draft translation queued',
        schemeId: id,
        force,
      });
    }

    const result = await translateSchemeToHindi(id, { force });
    return res.status(200).json(result);
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.message || 'Translation failed',
      success: false,
    });
  }
};
