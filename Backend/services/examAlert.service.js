import User from "../models/user.model.js";
import Notification from "../models/notification.model.js";
import { sendAlertEmail } from "./mail.service.js";
import { UPDATE_TYPE_LABELS } from "../utils/examConstants.js";

const escapeHtml = (value = "") =>
    String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

export const fanOutExamUpdate = async ({ exam, update }) => {
    const followers = await User.find({
        followedExams: exam._id,
    }).select("email alertPrefs");

    if (!followers.length) {
        return { notified: 0, emailed: 0 };
    }

    const typeLabel = UPDATE_TYPE_LABELS[update.type] || "Update";
    const title = update.title || `${typeLabel} for ${exam.examName}`;
    const body = update.body || `${typeLabel} published for ${exam.shortTitle}.`;
    const officialUrl = update.officialUrl || "";

    const inAppFollowers = followers.filter(
        (user) => user.alertPrefs?.inApp !== false
    );
    if (inAppFollowers.length) {
        await Notification.insertMany(
            inAppFollowers.map((user) => ({
                userId: user._id,
                examId: exam._id,
                updateId: update._id,
                type: update.type,
                title,
                body,
                officialUrl,
                read: false,
            }))
        );
    }

    const emailFollowers = followers.filter(
        (user) => user.alertPrefs?.email !== false && user.email
    );

    let emailed = 0;
    await Promise.all(
        emailFollowers.map(async (user) => {
            const result = await sendAlertEmail({
                to: user.email,
                subject: `${typeLabel}: ${exam.examName}`,
                text: `${title}\n\n${body}${officialUrl ? `\n\nOfficial link: ${officialUrl}` : ""}\n\nAlways verify on the official commission website.`,
                html: `
                    <p><strong>${escapeHtml(title)}</strong></p>
                    <p>${escapeHtml(body)}</p>
                    ${officialUrl ? `<p><a href="${escapeHtml(officialUrl)}">Official source</a></p>` : ""}
                    <p style="color:#64748b;font-size:12px;">AspirantPulse is an aggregator. Always verify dates and documents on the official commission website.</p>
                `,
            });
            if (result?.sent) emailed += 1;
        })
    );

    return { notified: inAppFollowers.length, emailed };
};
