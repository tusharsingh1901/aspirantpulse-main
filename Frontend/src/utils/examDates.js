import { daysUntil } from "./examAction";

export const MILESTONES = [
  ["notificationDate", "Notification"],
  ["applyStart", "Applications open"],
  ["applyEnd", "Last date to apply"],
  ["correctionEnd", "Correction window closes"],
  ["admitCardDate", "Admit card"],
  ["examDate", "Exam"],
  ["resultDate", "Result"],
];

export const examMilestones = (exam) =>
  MILESTONES.map(([key, label]) => {
    const value = exam?.dates?.[key];
    const days = daysUntil(value);
    return { key, label, value, days };
  }).filter((item) => item.days !== null);

export const nextMilestone = (exam) => {
  const items = examMilestones(exam);
  const upcoming = items.filter((item) => item.days >= 0).sort((a, b) => a.days - b.days);
  if (upcoming.length) return { ...upcoming[0], state: "upcoming" };
  const past = items.sort((a, b) => b.days - a.days);
  if (past.length) return { ...past[0], state: "past" };
  return { state: "none" };
};

const STATE_ORDER = { upcoming: 0, past: 1, none: 2 };

export const sortByNextDate = (exams) =>
  exams
    .map((exam) => ({ exam, next: nextMilestone(exam) }))
    .sort((a, b) => {
      const order = STATE_ORDER[a.next.state] - STATE_ORDER[b.next.state];
      if (order !== 0) return order;
      if (a.next.state === "upcoming") return a.next.days - b.next.days;
      if (a.next.state === "past") return b.next.days - a.next.days;
      return 0;
    });

export const urgencyClass = (days) => {
  if (days === null || days === undefined || days < 0) return "text-muted";
  if (days <= 3) return "text-danger";
  if (days <= 10) return "text-warning";
  return "text-ink";
};
