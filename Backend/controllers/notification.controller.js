import Notification from "../models/notification.model.js";

export const getMyNotifications = async (req, res) => {
    try {
        const notifications = await Notification.find({ userId: req.user._id })
            .sort({ createdAt: -1 })
            .limit(100)
            .populate("examId", "examName shortTitle board status")
            .lean();

        const unreadCount = await Notification.countDocuments({
            userId: req.user._id,
            read: false,
        });

        res.status(200).json({ notifications, unreadCount });
    } catch (error) {
        res.status(500).json({ message: "Error retrieving notifications" });
    }
};

export const markNotificationRead = async (req, res) => {
    try {
        const notification = await Notification.findOneAndUpdate(
            { _id: req.params.id, userId: req.user._id },
            { read: true },
            { new: true }
        );

        if (!notification) {
            return res.status(404).json({ message: "Notification not found" });
        }

        res.status(200).json(notification);
    } catch (error) {
        res.status(500).json({ message: "Error updating notification" });
    }
};

export const markAllNotificationsRead = async (req, res) => {
    try {
        await Notification.updateMany(
            { userId: req.user._id, read: false },
            { read: true }
        );
        res.status(200).json({ success: true });
    } catch (error) {
        res.status(500).json({ message: "Error updating notifications" });
    }
};
