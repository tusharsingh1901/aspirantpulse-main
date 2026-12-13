import { GoogleGenerativeAI } from '@google/generative-ai';

/**
 * Shared Gemini generateContent with model fallbacks for current API availability.
 */
export async function generateGeminiText(prompt, options = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.includes('dummy')) {
    throw new Error(
      'GEMINI_API_KEY is missing or still a dummy value. Set a real key in Backend/.env'
    );
  }

  const preferred =
    options.model ||
    process.env.GEMINI_CHAT_MODEL ||
    process.env.GEMINI_TRANSLATE_MODEL;

  const modelCandidates = [
    preferred,
    'gemini-3.5-flash',
    'gemini-3.6-flash',
    'gemini-3.1-flash-lite',
    'gemini-2.5-flash',
    'gemini-flash-latest',
  ].filter(Boolean);

  const modelsToTry = [...new Set(modelCandidates)];
  const genAI = new GoogleGenerativeAI(apiKey);

  let lastError = null;
  for (const modelName of modelsToTry) {
    try {
      console.log(`[gemini] Trying model: ${modelName}`);
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(prompt);
      const text = result?.response?.text?.() || '';
      console.log(`[gemini] Using model: ${modelName}`);
      return text;
    } catch (err) {
      lastError = err;
      const msg = err?.message || String(err);
      console.warn(`[gemini] Model ${modelName} failed: ${msg.split('\n')[0]}`);
      if (
        /404|no longer available|not found|limit: 0|Too Many Requests|429/i.test(
          msg
        )
      ) {
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error('No Gemini model succeeded');
}
