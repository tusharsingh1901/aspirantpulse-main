import express from "express";
import {
    getAllExams,
    getExamById,
    getExamStats,
    getFilteredExams,
    followExam,
    unfollowExam,
    getFollowedExams,
    createExam,
    updateExam,
    publishExamUpdate,
    listAdminExams,
} from "../../controllers/exam.controller.js";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import { requireAdmin } from "../../middlewares/admin.middleware.js";

const router = express.Router();

router.get("/stats", getExamStats);
router.get("/filtered", getFilteredExams);
router.get("/following", verifyJWT, getFollowedExams);
router.get("/admin", verifyJWT, requireAdmin, listAdminExams);
router.post("/follow", verifyJWT, followExam);
router.delete("/follow/:id", verifyJWT, unfollowExam);
router.post("/", verifyJWT, requireAdmin, createExam);
router.put("/:id", verifyJWT, requireAdmin, updateExam);
router.post("/:id/updates", verifyJWT, requireAdmin, publishExamUpdate);
router.get("/", getAllExams);
router.get("/:id", getExamById);

export default router;
