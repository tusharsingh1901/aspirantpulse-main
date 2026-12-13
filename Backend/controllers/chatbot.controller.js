import { generateExamResponse } from "../services/chatbot.service.js";
import Exam from "../models/exam.model.js";

export const getExamResponse = async (req, res) => {
    try {
        const examId = req.body.examId || req.body.schemeId;
        const { question, language = "en" } = req.body;

        if (!examId || !question) {
            return res.status(400).json({
                message: "Exam ID and question are required",
            });
        }

        const exam = await Exam.findById(examId);
        if (!exam) {
            return res.status(404).json({
                message: "Exam not found",
            });
        }

        const response = await generateExamResponse(exam, question, language);
        res.status(200).json({ response });
    } catch (error) {
        console.error("Error in chatbot response:", error);
        res.status(500).json({
            message: "Error generating response",
        });
    }
};

export const getSchemeResponse = getExamResponse;
