import { STATUS_LABELS } from "../../../utils/examConstants";

export const BOARD_POSTER = {
  UPSC: "from-[#0B1B3A] via-[#12305F] to-[#1D4ED8]",
  SSC: "from-[#3B0A12] via-[#7F1D1D] to-[#DC2626]",
  IBPS: "from-[#082F49] via-[#1E3A8A] to-[#2563EB]",
  SBI: "from-[#042F2E] via-[#0F766E] to-[#155E75]",
  RRB: "from-[#431407] via-[#9A3412] to-[#EA580C]",
  StatePSC: "from-[#052E16] via-[#166534] to-[#15803D]",
  Other: "from-[#18181B] via-[#3F3F46] to-[#52525B]",
};

export const notificationHref = (exam) => {
  const links = exam.officialLinks || {};
  if (exam.status === "result_out" && links.result) return links.result;
  if (exam.status === "admit_card" && links.admitCard) return links.admitCard;
  if (links.notification) return links.notification;
  if (links.apply) return links.apply;
  if (exam._id) return `/exam/${exam._id}`;
  return "/exams";
};

export const isExternalHref = (href) => /^https?:\/\//.test(href);

export const posterYear = (exam) => {
  const raw = exam.dates?.examDate || exam.dates?.notificationDate || exam.dates?.resultDate;
  if (!raw) return "";
  const year = new Date(raw).getFullYear();
  return Number.isNaN(year) ? "" : String(year);
};

export const posterMeta = (exam) => {
  const year = posterYear(exam);
  const kind = STATUS_LABELS[exam.status] || "Notification";
  return year ? `${kind} · ${year}` : kind;
};

export const buildRows = (exams) => {
  const list = exams;
  const byStatus = (statuses) => list.filter((exam) => statuses.includes(exam.status));
  const latest = [...list].sort((a, b) => {
    const aDate = new Date(a.dates?.notificationDate || a.dates?.examDate || 0);
    const bDate = new Date(b.dates?.notificationDate || b.dates?.examDate || 0);
    return bDate - aDate;
  });

  const rows = [
    { title: "Latest notifications", items: latest.slice(0, 5) },
    { title: "Apply window open", items: byStatus(["apply_open", "notification_out"]) },
    { title: "Admit cards & results", items: byStatus(["admit_card", "result_out"]) },
    { title: "Coming up this year", items: byStatus(["upcoming"]) },
  ];

  return rows
    .map((row) => ({ ...row, items: row.items.slice(0, 5) }))
    .filter((row) => row.items.length > 0);
};
