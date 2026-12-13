import express from "express";
import usersRoutes from "./users.routes.js";
import recommendRoutes from "./recommendations.routes.js";
import chatbotRoutes from "./chatbot.routes.js";
import examsRoutes from "./exams.routes.js";
import notificationsRoutes from "./notifications.routes.js";

const router = express.Router();

router.use("/users", usersRoutes);
router.use("/exams", examsRoutes);
router.use("/notifications", notificationsRoutes);
router.use("/recommendations", recommendRoutes);
router.use("/chatbot", chatbotRoutes);
router.use("/", (req, res) => {
    res.send("API V1 Running");
});

export default router;
