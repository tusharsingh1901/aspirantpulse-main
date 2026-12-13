import express from "express";
import {
    getMyNotifications,
    markNotificationRead,
    markAllNotificationsRead,
} from "../../controllers/notification.controller.js";
import { verifyJWT } from "../../middlewares/auth.middleware.js";

const router = express.Router();

router.get("/", verifyJWT, getMyNotifications);
router.patch("/:id/read", verifyJWT, markNotificationRead);
router.post("/read-all", verifyJWT, markAllNotificationsRead);

export default router;
