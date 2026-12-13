import { STATUS_LABELS } from "../../../utils/examConstants";

export const FALLBACK_EXAMS = [
  {
    _id: "local:upsc-cse-2026",
    shortTitle: "UPSC CSE 2026",
    examName: "UPSC Civil Services Examination 2026",
    board: "UPSC",
    categories: ["Civil Services"],
    level: "Central",
    educationRequired: "Graduate",
    status: "upcoming",
    dates: { notificationDate: "2026-02-11", examDate: "2026-05-24" },
    officialLinks: { notification: "https://upsc.gov.in" },
  },
  {
    _id: "local:ssc-cgl-2026",
    shortTitle: "SSC CGL 2026",
    examName: "SSC Combined Graduate Level 2026",
    board: "SSC",
    categories: ["Civil Services"],
    level: "Central",
    educationRequired: "Graduate",
    status: "notification_out",
    dates: {
      notificationDate: "2026-04-01",
      applyStart: "2026-04-01",
      applyEnd: "2026-09-18",
      correctionEnd: "2026-09-18",
      examDate: "2026-07-15",
    },
    officialLinks: { notification: "https://ssc.gov.in", apply: "https://ssc.gov.in" },
  },
  {
    _id: "local:ibps-po-2026",
    shortTitle: "IBPS PO 2026",
    examName: "IBPS PO / MT CRP XV",
    board: "IBPS",
    categories: ["Banking"],
    level: "Central",
    educationRequired: "Graduate",
    status: "apply_open",
    dates: {
      notificationDate: "2026-07-01",
      applyStart: "2026-07-01",
      applyEnd: "2026-09-14",
      examDate: "2026-08-20",
    },
    officialLinks: { notification: "https://www.ibps.in", apply: "https://www.ibps.in" },
  },
  {
    _id: "local:sbi-clerk-2026",
    shortTitle: "SBI Clerk 2026",
    examName: "SBI Clerk Junior Associate 2026",
    board: "SBI",
    categories: ["Banking"],
    level: "Central",
    educationRequired: "Graduate",
    status: "apply_open",
    dates: {
      notificationDate: "2026-09-12",
      applyStart: "2026-09-12",
      applyEnd: "2026-09-24",
    },
    officialLinks: { notification: "https://sbi.co.in/web/careers", apply: "https://sbi.co.in/web/careers" },
  },
  {
    _id: "local:rrb-ntpc-ug",
    shortTitle: "RRB NTPC UG",
    examName: "RRB NTPC Undergraduate 2026",
    board: "RRB",
    categories: ["Railways"],
    level: "Central",
    educationRequired: "12th Pass",
    status: "admit_card",
    dates: { notificationDate: "2025-09-14", examDate: "2026-06-10" },
    officialLinks: { notification: "https://www.rrbcdg.gov.in", admitCard: "https://www.rrbcdg.gov.in" },
  },
  {
    _id: "local:uppsc-pcs-2026",
    shortTitle: "UPPSC PCS 2026",
    examName: "UPPSC Combined State / Upper Subordinate 2026",
    board: "StatePSC",
    categories: ["Civil Services"],
    level: "State",
    state: "Uttar Pradesh",
    educationRequired: "Graduate",
    status: "upcoming",
    dates: { notificationDate: "2026-03-01" },
    officialLinks: { notification: "https://uppsc.up.nic.in" },
  },
  {
    _id: "local:ctet-2026",
    shortTitle: "CTET 2026",
    examName: "CTET July 2026",
    board: "Other",
    categories: ["Teaching"],
    level: "Central",
    educationRequired: "12th Pass",
    status: "upcoming",
    dates: { notificationDate: "2026-04-15", examDate: "2026-07-07" },
    officialLinks: { notification: "https://ctet.nic.in" },
  },
  {
    _id: "local:ibps-rrb-clerk",
    shortTitle: "IBPS RRB Clerk",
    examName: "IBPS RRB Office Assistant 2026",
    board: "IBPS",
    categories: ["Banking"],
    level: "Central",
    educationRequired: "Graduate",
    status: "result_out",
    dates: { resultDate: "2026-01-15" },
    officialLinks: { result: "https://www.ibps.in" },
  },
];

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
  const list = exams.length ? exams : FALLBACK_EXAMS;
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
