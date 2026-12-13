import { Schema } from 'mongoose';

/**
 * Per-language scheme content. Language-neutral fields stay on Schemesv2 root
 * (dates, state, level, tags, category, ministry, eligibility enums, etc.).
 */
const schemeTranslationSchema = new Schema(
  {
    language_code: {
      type: String,
      required: true,
      enum: ['en', 'hi'],
      lowercase: true,
      trim: true,
    },
    schemeName: { type: String, default: '' },
    schemeShortTitle: { type: String, default: '' },
    detailedDescription_md: { type: String, default: '' },
    eligibilityDescription_md: { type: String, default: '' },
    benefits: [{ type: Object }],
    applicationProcess: [{ type: Object }],
    faqs: [
      {
        question: String,
        answer: String,
      },
    ],
    documents_required: [{ type: Object }],
    is_machine_translated: {
      type: Boolean,
      default: true,
    },
    is_reviewed: {
      type: Boolean,
      default: false,
    },
    reviewed_by: {
      type: String,
      default: null,
    },
    reviewed_at: {
      type: Date,
      default: null,
    },
  },
  { _id: false, timestamps: true }
);

export default schemeTranslationSchema;
