import { STATUS_LABELS } from "./examConstants";
import { formatDate } from "./localeFormat";

const STATUS_ORDER = [
  "upcoming",
  "notification_out",
  "apply_open",
  "apply_closed",
  "admit_card",
  "exam_conducted",
  "result_out",
];

export const JOURNEY_STAGES = [
  { key: "notification", label: "Notification", status: "notification_out" },
  { key: "application", label: "Application", status: "apply_open" },
  { key: "application_status", label: "Application status", status: "apply_closed" },
  { key: "exam_city", label: "Exam city", status: "admit_card" },
  { key: "admit_card", label: "Admit card", status: "admit_card" },
  { key: "exam", label: "Exam", status: "exam_conducted" },
  { key: "answer_key", label: "Answer key", status: "exam_conducted" },
  { key: "result", label: "Result", status: "result_out" },
  { key: "cut_off", label: "Cut-off", status: "result_out" },
];

export const daysUntil = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);
  return Math.round((date - now) / 86400000);
};

export const statusIndex = (status) => {
  const index = STATUS_ORDER.indexOf(status);
  return index === -1 ? 0 : index;
};

export const getActionTone = (exam) => {
  const days = daysUntil(exam.dates?.applyEnd);
  if (exam.status === "result_out") {
    return { key: "result", label: "Result declared", tone: "result" };
  }
  if (exam.status === "admit_card") {
    return { key: "admit", label: "Admit card available", tone: "admit" };
  }
  if (
    ["apply_open", "upcoming", "notification_out"].includes(exam.status) &&
    days !== null &&
    days < 0
  ) {
    return { key: "closed", label: "Application closed", tone: "critical" };
  }
  if (exam.status === "apply_open" && days !== null && days <= 3 && days >= 0) {
    return { key: "closing", label: "Application closing soon", tone: "urgent" };
  }
  if (exam.status === "apply_open") {
    return { key: "open", label: "Applications open", tone: "open" };
  }
  if (exam.status === "notification_out") {
    return { key: "notification", label: "Notification out", tone: "open" };
  }
  if (exam.status === "apply_closed") {
    return { key: "closed", label: "Application closed", tone: "critical" };
  }
  return { key: "upcoming", label: STATUS_LABELS[exam.status] || "Upcoming", tone: "upcoming" };
};

export const toneClass = (tone) => {
  if (tone === "open") return "text-success";
  if (tone === "urgent") return "text-danger";
  if (tone === "critical") return "text-danger";
  if (tone === "admit") return "text-accent";
  if (tone === "result") return "text-ink";
  return "text-ink-muted";
};

export const toneDot = (tone) => {
  if (tone === "open") return "bg-success";
  if (tone === "urgent") return "bg-warning";
  if (tone === "critical") return "bg-danger";
  if (tone === "admit") return "bg-primary";
  if (tone === "result") return "bg-warning";
  return "bg-ink-muted/50";
};

export const primaryAction = (exam) => {
  const links = exam.officialLinks || {};
  if (exam.status === "result_out" && links.result) {
    return { label: "View result", href: links.result, external: true };
  }
  if (exam.status === "admit_card" && links.admitCard) {
    return { label: "View admit card", href: links.admitCard, external: true };
  }
  const applyDays = daysUntil(exam.dates?.applyEnd);
  if (exam.status === "apply_open" && (applyDays === null || applyDays >= 0) && links.apply) {
    return { label: "Apply now", href: links.apply, external: true };
  }
  if (exam._id) {
    return { label: "View exam", href: `/exam/${exam._id}`, external: false };
  }
  if (links.notification) {
    return { label: "View notification", href: links.notification, external: true };
  }
  return { label: "View exam", href: "/exams", external: false };
};

export const journeyState = (exam, stage) => {
  const current = statusIndex(exam.status);
  const stageIndex = statusIndex(stage.status);
  if (exam.status === "upcoming") {
    return stage.key === "notification" ? "current" : "todo";
  }
  if (stage.key === "exam_city") {
    return current >= statusIndex("admit_card") ? "done" : current >= statusIndex("apply_closed") ? "current" : "todo";
  }
  if (stage.key === "answer_key") {
    return current >= statusIndex("result_out") ? "done" : exam.status === "exam_conducted" ? "current" : "todo";
  }
  if (stage.key === "cut_off") {
    return exam.status === "result_out" ? "current" : "todo";
  }
  if (current > stageIndex) return "done";
  if (current === stageIndex) return "current";
  return "todo";
};

export const formatDeadline = (exam) => {
  const days = daysUntil(exam.dates?.applyEnd);
  if (days === null) return formatDate(exam.dates?.examDate);
  if (days < 0) return "Closed";
  if (days === 0) return "Today";
  if (days === 1) return "1 day";
  return `${days} days`;
};
