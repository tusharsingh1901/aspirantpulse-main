import Exam from "../models/exam.model.js";
import User from "../models/user.model.js";
import { attachMatchScores, MIN_MATCH_SCORE } from "../utils/matchScore.js";
import { withLiveStatus } from "../utils/examStatus.js";

const EXAM_FIELDS =
    "examName shortTitle board categories level state status tags educationRequired dates officialLinks detailedDescription_md eligibilityDescription_md";

const paginateScoredExams = (exams, page, limit) => {
    const totalExams = exams.length;
    const totalPages = Math.max(1, Math.ceil(totalExams / limit) || 1);
    const safePage = Math.min(Math.max(page, 1), totalPages);
    const start = (safePage - 1) * limit;

    return {
        exams: exams.slice(start, start + limit),
        schemes: exams.slice(start, start + limit),
        totalPages,
        currentPage: safePage,
        totalExams,
        totalSchemes: totalExams,
        hasNextPage: safePage < totalPages,
        hasPrevPage: safePage > 1,
        minMatchScore: MIN_MATCH_SCORE,
    };
};

export const generateRecommendations = async (userId, options) => {
    try {
        const userProfile = await User.findById(userId);
        if (!userProfile) {
            throw new Error("User not found");
        }

        const andConditions = [];

        if (userProfile.state) {
            andConditions.push({
                $or: [
                    { state: userProfile.state },
                    { level: "Central" },
                    { state: null },
                    { state: "" },
                    { state: { $exists: false } },
                ],
            });
        }

        if (userProfile.interests?.length) {
            andConditions.push({
                $or: [
                    { categories: { $in: userProfile.interests } },
                    { board: { $in: userProfile.interests } },
                    { tags: { $in: userProfile.interests } },
                ],
            });
        }

        const query = andConditions.length > 0 ? { $and: andConditions } : {};
        const page = options.page || 1;
        const limit = options.limit || 16;
        const minScore = options.minScore ?? MIN_MATCH_SCORE;

        const matchingExams = (await Exam.find(query).select(EXAM_FIELDS).lean()).map((exam) => withLiveStatus(exam));
        const scoredExams = attachMatchScores(userProfile, matchingExams, { minScore });

        return paginateScoredExams(scoredExams, page, limit);
    } catch (error) {
        console.error("Error generating recommendations:", error.stack);
        throw new Error("Could not generate recommendations: " + error.message);
    }
};
