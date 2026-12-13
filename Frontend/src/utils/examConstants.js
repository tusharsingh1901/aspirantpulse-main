export const EXAM_BOARDS = ["UPSC", "SSC", "IBPS", "SBI", "RRB", "StatePSC", "Other"];

export const EXAM_CATEGORIES = [
  "Civil Services",
  "Banking",
  "Railways",
  "Defence",
  "Teaching",
  "Police",
  "Engineering",
  "Insurance",
];

export const EXAM_LEVELS = ["Central", "State"];

export const EXAM_STATUSES = [
  "upcoming",
  "notification_out",
  "apply_open",
  "apply_closed",
  "admit_card",
  "exam_conducted",
  "result_out",
];

export const EXAM_UPDATE_TYPES = [
  "notification",
  "admit_card",
  "result",
  "date_change",
  "other",
];

export const EDUCATION_LEVELS = [
  "Below 10th",
  "10th Pass",
  "12th Pass",
  "Graduate",
  "Post Graduate",
  "Any",
];

export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Bihar",
  "Delhi",
  "Gujarat",
  "Haryana",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Punjab",
  "Rajasthan",
  "Tamil Nadu",
  "Telangana",
  "Uttar Pradesh",
  "West Bengal",
];

export const STATUS_LABELS = {
  upcoming: "Upcoming",
  notification_out: "Notification out",
  apply_open: "Apply open",
  apply_closed: "Apply closed",
  admit_card: "Admit card",
  exam_conducted: "Exam conducted",
  result_out: "Result out",
};

export const UPDATE_TYPE_LABELS = {
  notification: "Notification",
  admit_card: "Admit card",
  result: "Result",
  date_change: "Date change",
  other: "Update",
};

export const statusDotClass = (status) => {
  if (status === "apply_open" || status === "notification_out") return "bg-success";
  if (status === "result_out" || status === "admit_card") return "bg-primary";
  if (status === "apply_closed") return "bg-danger";
  return "bg-slate-300";
};
