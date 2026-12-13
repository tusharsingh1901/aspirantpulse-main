import { Schema, model } from "mongoose";
import { EXAM_UPDATE_TYPES } from "../utils/examConstants.js";

const examUpdateSchema = new Schema(
    {
        examId: {
            type: Schema.Types.ObjectId,
            ref: "Exam",
            required: true,
            index: true,
        },
        type: {
            type: String,
            enum: EXAM_UPDATE_TYPES,
            required: true,
        },
        title: {
            type: String,
            required: true,
            trim: true,
        },
        body: {
            type: String,
            default: "",
        },
        officialUrl: {
            type: String,
            default: "",
        },
        publishedBy: {
            type: Schema.Types.ObjectId,
            ref: "User",
        },
        publishedAt: {
            type: Date,
            default: Date.now,
        },
    },
    { timestamps: true }
);

examUpdateSchema.index({ examId: 1, publishedAt: -1 });

const ExamUpdate = model("ExamUpdate", examUpdateSchema);

export default ExamUpdate;
