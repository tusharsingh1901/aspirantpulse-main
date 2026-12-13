import {
  Landmark, Building2, TrainFront, Shield, GraduationCap,
  BadgeCheck, Wrench, FileText,
} from "lucide-react";

const BOARD_ICON_MAP = {
  UPSC: { icon: Landmark, color: "bg-indigo-100 text-indigo-600" },
  SSC: { icon: BadgeCheck, color: "bg-blue-100 text-blue-600" },
  IBPS: { icon: Building2, color: "bg-emerald-100 text-emerald-600" },
  SBI: { icon: Building2, color: "bg-teal-100 text-teal-600" },
  RRB: { icon: TrainFront, color: "bg-orange-100 text-orange-600" },
  StatePSC: { icon: Landmark, color: "bg-violet-100 text-violet-600" },
  Other: { icon: FileText, color: "bg-primary-light text-primary" },
};

const CATEGORY_ICON_MAP = [
  { match: /civil|upsc|ssc/i, icon: Landmark, color: "bg-indigo-100 text-indigo-600" },
  { match: /bank/i, icon: Building2, color: "bg-emerald-100 text-emerald-600" },
  { match: /rail/i, icon: TrainFront, color: "bg-orange-100 text-orange-600" },
  { match: /defence|police/i, icon: Shield, color: "bg-red-100 text-red-600" },
  { match: /teach|ctet/i, icon: GraduationCap, color: "bg-blue-100 text-blue-600" },
  { match: /engineer/i, icon: Wrench, color: "bg-amber-100 text-amber-600" },
];

export const getExamIcon = (exam) => {
  if (exam?.board && BOARD_ICON_MAP[exam.board]) {
    return BOARD_ICON_MAP[exam.board];
  }

  const searchText = [
    exam?.categories?.[0],
    exam?.tags?.[0],
    exam?.examName,
  ].filter(Boolean).join(" ");

  for (const { match, icon, color } of CATEGORY_ICON_MAP) {
    if (match.test(searchText)) return { icon, color };
  }

  return { icon: FileText, color: "bg-primary-light text-primary" };
};

export const getSchemeIcon = getExamIcon;
