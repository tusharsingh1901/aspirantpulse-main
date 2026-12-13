/**
 * Stage 3: Batch-translate schemes missing a Hindi row.
 *
 * SAFE: does nothing until you pass --apply
 *
 * Usage:
 *   node scripts/translate-all-schemes.js                 # list only
 *   node scripts/translate-all-schemes.js --apply         # translate all missing
 *   node scripts/translate-all-schemes.js --apply --limit=10
 *   node scripts/translate-all-schemes.js --apply --delay=1500
 *
 * Do NOT run --apply on production without explicit confirmation.
 */
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../db/index.js';
import {
  listSchemesMissingHindi,
  translateSchemeToHindi,
} from '../services/schemeTranslation.service.js';

dotenv.config();

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const limitArg = args.find((a) => a.startsWith('--limit='));
const delayArg = args.find((a) => a.startsWith('--delay='));
const LIMIT = limitArg ? parseInt(limitArg.split('=')[1], 10) : 0;
const DELAY_MS = delayArg ? parseInt(delayArg.split('=')[1], 10) : 1200;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const run = async () => {
  await connectDB();
  const schemes = await listSchemesMissingHindi({ limit: LIMIT });
  console.log(
    `\nMode: ${APPLY ? 'APPLY' : 'LIST-ONLY (pass --apply to translate)'}`
  );
  console.log(`Schemes missing Hindi: ${schemes.length}\n`);

  if (!APPLY) {
    schemes.slice(0, 20).forEach((s) => {
      console.log(`- ${s._id} | ${s.schemeName?.slice(0, 70) || '(no name)'}`);
    });
    if (schemes.length > 20) console.log(`... and ${schemes.length - 20} more`);
    console.log('\nList complete. Re-run with --apply after confirmation.');
    await mongoose.disconnect();
    return;
  }

  let ok = 0;
  let failed = 0;

  for (const s of schemes) {
    try {
      const result = await translateSchemeToHindi(String(s._id));
      if (result.skipped) {
        console.log(`SKIP ${s._id}: ${result.reason}`);
      } else {
        ok += 1;
        console.log(`OK   ${s._id} → ${result.hindiTitle?.slice(0, 50)}`);
      }
    } catch (err) {
      failed += 1;
      console.error(`FAIL ${s._id}: ${err.message || err}`);
    }
    await sleep(DELAY_MS);
  }

  console.log(`\nDone. ok=${ok} failed=${failed}`);
  await mongoose.disconnect();
};

run().catch(async (err) => {
  console.error(err);
  try {
    await mongoose.disconnect();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
