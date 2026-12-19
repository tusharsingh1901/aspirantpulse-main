import dotenv from "dotenv";
import mongoose from "mongoose";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
import connectDB from "../db/index.js";
import Exam from "../models/exam.model.js";
import ExamUpdate from "../models/examUpdate.model.js";
import { resolveRewriteModel, rewriteConfigured, rewriteExamCopy } from "./examRewrite.service.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(__dirname, "../.env") });

const CONCURRENCY = Number(process.env.REWRITE_CONCURRENCY || 2);

const firstParagraph = (text) => String(text || "").split("\n\n")[0] || "";

const rephraseExams = async () => {
  if (!rewriteConfigured()) {
    throw new Error("Set OPENAI_API_KEY and OPENAI_API_BASE before rephrasing exams.");
  }

  await connectDB();
  const model = await resolveRewriteModel();
  console.log(`Rephrasing exam copy with ${model}. Dates and eligibility fields will not be changed.`);

  const exams = await Exam.find({}).sort({ examName: 1 });
  let updated = 0;
  let failed = 0;
  let index = 0;

  const workers = Array.from({ length: Math.max(1, CONCURRENCY) }, async () => {
    while (index < exams.length) {
      const exam = exams[index];
      index += 1;
      const beforeDates = JSON.stringify(exam.dates || {});
      const beforeEligibility = exam.educationRequired;
      try {
        const rewritten = await rewriteExamCopy(exam);
        await Exam.updateOne(
          { _id: exam._id },
          {
            $set: {
              detailedDescription_md: rewritten.detailedDescription_md,
              eligibilityDescription_md: rewritten.eligibilityDescription_md,
              faqs: rewritten.faqs,
            },
          }
        );
        const updates = await ExamUpdate.find({ examId: exam._id });
        for (const update of updates) {
          if (update.body && update.body === firstParagraph(exam.detailedDescription_md)) {
            update.body = firstParagraph(rewritten.detailedDescription_md);
            await update.save();
          }
        }
        const saved = await Exam.findById(exam._id).lean();
        if (JSON.stringify(saved.dates || {}) !== beforeDates || saved.educationRequired !== beforeEligibility) {
          throw new Error("A locked exam field changed during save.");
        }
        updated += 1;
        console.log(`Rephrased ${updated + failed}/${exams.length}: ${exam.shortTitle}`);
      } catch (error) {
        failed += 1;
        console.error(`Left unchanged ${exam.shortTitle}: ${error.message}`);
      }
    }
  });

  await Promise.all(workers);
  console.log(`Done. Rephrased: ${updated} | Unchanged after failure: ${failed} | Total: ${exams.length}`);
  await mongoose.disconnect();
  if (failed) process.exitCode = 1;
};

rephraseExams().catch((error) => {
  console.error("Exam rephrase failed:", error.message || error);
  process.exit(1);
});
