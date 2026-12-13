/**
 * Stage 3: Translate one scheme's English content → Hindi draft (Gemini + glossary).
 *
 * Usage:
 *   node scripts/translate-scheme.js <scheme_id>
 *   node scripts/translate-scheme.js <scheme_id> --force
 *
 * Requires: Backend/.env with real GEMINI_API_KEY and MONGODB_URL
 * Does NOT mark Hindi as reviewed.
 */
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../db/index.js';
import { translateSchemeToHindi } from '../services/schemeTranslation.service.js';

dotenv.config();

const schemeId = process.argv[2];
const force = process.argv.includes('--force');

if (!schemeId || schemeId.startsWith('--')) {
  console.error('Usage: node scripts/translate-scheme.js <scheme_id> [--force]');
  process.exit(1);
}

const run = async () => {
  await connectDB();
  console.log(`Translating scheme ${schemeId}${force ? ' (force)' : ''}...`);
  try {
    const result = await translateSchemeToHindi(schemeId, { force });
    console.log(JSON.stringify(result, null, 2));
  } catch (err) {
    console.error('Translation failed:', err.message || err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

run();
