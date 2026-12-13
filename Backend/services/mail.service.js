import nodemailer from "nodemailer";

const hasSmtpConfig = () =>
    Boolean(process.env.SMTP_URL || process.env.SMTP_HOST);

const createTransport = () => {
    if (process.env.SMTP_URL) {
        return nodemailer.createTransport(process.env.SMTP_URL);
    }

    return nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === "true",
        auth: process.env.SMTP_USER
            ? {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS,
            }
            : undefined,
    });
};

export const sendAlertEmail = async ({ to, subject, html, text }) => {
    if (!to) return { skipped: true, reason: "missing-recipient" };
    if (!hasSmtpConfig()) {
        console.warn(`SMTP not configured; skipping email to ${to}`);
        return { skipped: true, reason: "smtp-unconfigured" };
    }

    const from = process.env.SMTP_FROM || "AspirantPulse <alerts@aspirantpulse.in>";
    const transporter = createTransport();
    await transporter.sendMail({ from, to, subject, html, text });
    return { sent: true };
};
