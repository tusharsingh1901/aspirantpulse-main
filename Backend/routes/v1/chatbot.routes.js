import express from "express";
import { getExamResponse } from "../../controllers/chatbot.controller.js";

const router = express.Router();

router.post("/exam-response", getExamResponse);
router.post("/scheme-response", getExamResponse);

export default router;
