import { Schema, model } from "mongoose";
import { EXAM_UPDATE_TYPES } from "../utils/examConstants.js";

const notificationSchema = new Schema(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        examId: {
            type: Schema.Types.ObjectId,
            ref: "Exam",
            required: true,
        },
        updateId: {
            type: Schema.Types.ObjectId,
            ref: "ExamUpdate",
        },
        type: {
            type: String,
            enum: EXAM_UPDATE_TYPES,
            required: true,
        },
        title: {
            type: String,
            required: true,
        },
        body: {
            type: String,
            default: "",
        },
        officialUrl: {
            type: String,
            default: "",
        },
        read: {
            type: Boolean,
            default: false,
        },
    },
    { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, read: 1 });

const Notification = model("Notification", notificationSchema);

export default Notification;
