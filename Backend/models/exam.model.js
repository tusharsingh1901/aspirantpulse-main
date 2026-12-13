import { Schema, model } from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import {
    EXAM_BOARDS,
    EXAM_LEVELS,
    EXAM_STATUSES,
    EDUCATION_LEVELS,
} from "../utils/examConstants.js";

const examSchema = new Schema(
    {
        examName: {
            type: String,
            required: true,
            trim: true,
        },
        shortTitle: {
            type: String,
            required: true,
            trim: true,
        },
        board: {
            type: String,
            enum: EXAM_BOARDS,
            required: true,
        },
        categories: {
            type: [String],
            default: [],
        },
        level: {
            type: String,
            enum: EXAM_LEVELS,
            default: "Central",
        },
        state: {
            type: String,
            default: null,
        },
        tags: {
            type: [String],
            default: [],
        },
        status: {
            type: String,
            enum: EXAM_STATUSES,
            default: "upcoming",
        },
        educationRequired: {
            type: String,
            enum: [...EDUCATION_LEVELS, "Any"],
            default: "Any",
        },
        dates: {
            notificationDate: { type: Date, default: null },
            applyStart: { type: Date, default: null },
            applyEnd: { type: Date, default: null },
            examDate: { type: Date, default: null },
            admitCardDate: { type: Date, default: null },
            resultDate: { type: Date, default: null },
        },
        officialLinks: {
            notification: { type: String, default: "" },
            apply: { type: String, default: "" },
            admitCard: { type: String, default: "" },
            result: { type: String, default: "" },
        },
        detailedDescription_md: {
            type: String,
            default: "",
        },
        eligibilityDescription_md: {
            type: String,
            default: "",
        },
        faqs: [
            {
                question: String,
                answer: String,
            },
        ],
        documents_required: {
            type: [Schema.Types.Mixed],
            default: [],
        },
    },
    { timestamps: true }
);

examSchema.plugin(mongoosePaginate);

examSchema.index({ examName: "text", shortTitle: "text" });
examSchema.index({ board: 1, status: 1 });
examSchema.index({ categories: 1 });
examSchema.index({ state: 1, level: 1 });
examSchema.index({ tags: 1 });

const Exam = model("Exam", examSchema);

export default Exam;
