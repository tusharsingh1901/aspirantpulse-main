import mongoose from "mongoose";
import Exam from "../models/exam.model.js";
import ExamUpdate from "../models/examUpdate.model.js";
import User from "../models/user.model.js";
import { STATUS_FROM_UPDATE } from "../utils/examConstants.js";
import { fanOutExamUpdate } from "../services/examAlert.service.js";
import { statusFilter, withLiveStatus } from "../utils/examStatus.js";

const parseDate = (value) => {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

const pickExamPayload = (body = {}) => {
    const dates = body.dates || {};
    const officialLinks = body.officialLinks || {};

    return {
        examName: body.examName,
        shortTitle: body.shortTitle,
        board: body.board,
        categories: Array.isArray(body.categories) ? body.categories : [],
        level: body.level || "Central",
        state: body.state || null,
        tags: Array.isArray(body.tags) ? body.tags : [],
        status: body.status || "upcoming",
        educationRequired: body.educationRequired || "Any",
        dates: {
            notificationDate: parseDate(dates.notificationDate),
            applyStart: parseDate(dates.applyStart),
            applyEnd: parseDate(dates.applyEnd),
            examDate: parseDate(dates.examDate),
            admitCardDate: parseDate(dates.admitCardDate),
            resultDate: parseDate(dates.resultDate),
        },
        officialLinks: {
            notification: officialLinks.notification || "",
            apply: officialLinks.apply || "",
            admitCard: officialLinks.admitCard || "",
            result: officialLinks.result || "",
        },
        detailedDescription_md: body.detailedDescription_md || "",
        eligibilityDescription_md: body.eligibilityDescription_md || "",
        faqs: Array.isArray(body.faqs) ? body.faqs : [],
        documents_required: Array.isArray(body.documents_required)
            ? body.documents_required
            : [],
    };
};

const paginateOptions = (req, sort = { createdAt: -1 }) => ({
    page: parseInt(req.query.page, 10) || 1,
    limit: parseInt(req.query.limit, 10) || 12,
    sort,
    lean: true,
});

const listResponse = (result) => ({
    exams: result.docs.map((exam) => withLiveStatus(exam)),
    totalPages: result.totalPages,
    currentPage: result.page,
    totalExams: result.totalDocs,
});

export const getAllExams = async (req, res) => {
    try {
        const result = await Exam.paginate({}, paginateOptions(req));
        res.status(200).json(listResponse(result));
    } catch (error) {
        res.status(500).json({ message: "Error retrieving exams", error: error.message });
    }
};

export const getExamById = async (req, res) => {
    try {
        const exam = await Exam.findById(req.params.id).lean();
        if (!exam) {
            return res.status(404).json({ message: "Exam not found" });
        }

        const updates = await ExamUpdate.find({ examId: exam._id })
            .sort({ publishedAt: -1 })
            .lean();

        res.status(200).json({ ...withLiveStatus(exam), updates });
    } catch (error) {
        res.status(404).json({ message: "Exam not found" });
    }
};

export const getExamStats = async (req, res) => {
    try {
        const [total, central, state, open] = await Promise.all([
            Exam.countDocuments(),
            Exam.countDocuments({ level: "Central" }),
            Exam.countDocuments({ level: "State" }),
            Exam.countDocuments({
                $or: [
                    statusFilter("notification_out"),
                    statusFilter("apply_open"),
                    statusFilter("admit_card"),
                ],
            }),
        ]);
        res.status(200).json({ total, central, state, open });
    } catch (error) {
        res.status(500).json({ message: "Error fetching exam stats", error: error.message });
    }
};

export const getFilteredExams = async (req, res) => {
    try {
        const {
            search,
            board,
            category,
            state,
            status,
            level,
            examName,
        } = req.query;

        const andConditions = [];

        if (search) {
            andConditions.push({
                $or: [
                    { examName: { $regex: search, $options: "i" } },
                    { shortTitle: { $regex: search, $options: "i" } },
                    { board: { $regex: search, $options: "i" } },
                    { categories: { $regex: search, $options: "i" } },
                    { tags: { $regex: search, $options: "i" } },
                    { state: { $regex: search, $options: "i" } },
                    { detailedDescription_md: { $regex: search, $options: "i" } },
                ],
            });
        }

        if (examName) {
            andConditions.push({
                $or: [
                    { examName: { $regex: examName, $options: "i" } },
                    { shortTitle: { $regex: examName, $options: "i" } },
                ],
            });
        }

        if (board) andConditions.push({ board });
        if (level) andConditions.push({ level });
        if (status) andConditions.push(statusFilter(status));
        if (category) {
            const categories = category.split(",").map((item) => item.trim()).filter(Boolean);
            andConditions.push({ categories: { $in: categories } });
        }
        if (state) {
            andConditions.push({
                $or: [{ state }, { state: null }, { level: "Central" }],
            });
        }

        const filter = andConditions.length ? { $and: andConditions } : {};
        const result = await Exam.paginate(filter, paginateOptions(req));
        res.status(200).json(listResponse(result));
    } catch (error) {
        res.status(500).json({ message: "Error retrieving filtered exams", error: error.message });
    }
};

export const followExam = async (req, res) => {
    try {
        const { examId } = req.body;
        if (!examId || !mongoose.Types.ObjectId.isValid(examId)) {
            return res.status(400).json({ message: "Valid examId is required" });
        }

        const exam = await Exam.findById(examId);
        if (!exam) {
            return res.status(404).json({ message: "Exam not found" });
        }

        await User.findByIdAndUpdate(
            req.user._id,
            { $addToSet: { followedExams: exam._id } },
            { new: true }
        );

        res.status(200).json({ message: "Exam followed" });
    } catch (error) {
        res.status(500).json({ message: "Error following exam" });
    }
};

export const unfollowExam = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: "Invalid exam id" });
        }

        const user = await User.findByIdAndUpdate(
            req.user._id,
            { $pull: { followedExams: id } },
            { new: true }
        );

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        res.status(200).json({ success: true, message: "Exam unfollowed" });
    } catch (error) {
        res.status(500).json({ success: false, message: "Error unfollowing exam" });
    }
};

export const getFollowedExams = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select("followedExams");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        res.status(200).json(user.followedExams.map((id) => String(id)));
    } catch (error) {
        res.status(500).json({ message: "Error retrieving followed exams" });
    }
};

export const createExam = async (req, res) => {
    try {
        const payload = pickExamPayload(req.body);
        if (!payload.examName || !payload.shortTitle || !payload.board) {
            return res.status(400).json({ message: "examName, shortTitle, and board are required" });
        }
        const exam = await Exam.create(payload);
        res.status(201).json(exam);
    } catch (error) {
        res.status(500).json({ message: "Error creating exam", error: error.message });
    }
};

export const updateExam = async (req, res) => {
    try {
        const payload = pickExamPayload(req.body);
        const exam = await Exam.findByIdAndUpdate(req.params.id, payload, {
            new: true,
            runValidators: true,
        });
        if (!exam) {
            return res.status(404).json({ message: "Exam not found" });
        }
        res.status(200).json(exam);
    } catch (error) {
        res.status(500).json({ message: "Error updating exam", error: error.message });
    }
};

export const publishExamUpdate = async (req, res) => {
    try {
        const exam = await Exam.findById(req.params.id);
        if (!exam) {
            return res.status(404).json({ message: "Exam not found" });
        }

        const { type, title, body, officialUrl, dates, officialLinks, status } = req.body;
        if (!type || !title) {
            return res.status(400).json({ message: "type and title are required" });
        }

        const update = await ExamUpdate.create({
            examId: exam._id,
            type,
            title,
            body: body || "",
            officialUrl: officialUrl || "",
            publishedBy: req.user._id,
            publishedAt: new Date(),
        });

        const nextStatus = status || STATUS_FROM_UPDATE[type];
        if (nextStatus) exam.status = nextStatus;

        if (dates && typeof dates === "object") {
            Object.entries(dates).forEach(([key, value]) => {
                if (value !== undefined) {
                    exam.dates[key] = parseDate(value);
                }
            });
        }

        if (officialLinks && typeof officialLinks === "object") {
            Object.entries(officialLinks).forEach(([key, value]) => {
                if (value !== undefined) {
                    exam.officialLinks[key] = value;
                }
            });
        }

        if (officialUrl && type && exam.officialLinks[type] !== undefined && !exam.officialLinks[type]) {
            exam.officialLinks[type] = officialUrl;
        }

        await exam.save();

        const fanout = await fanOutExamUpdate({ exam, update });
        res.status(201).json({ update, exam, fanout });
    } catch (error) {
        res.status(500).json({ message: "Error publishing exam update", error: error.message });
    }
};

export const listAdminExams = async (req, res) => {
    try {
        const result = await Exam.paginate({}, paginateOptions(req, { updatedAt: -1 }));
        res.status(200).json(listResponse(result));
    } catch (error) {
        res.status(500).json({ message: "Error listing exams", error: error.message });
    }
};
