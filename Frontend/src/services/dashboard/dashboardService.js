import { getAllExams, getFilteredExams, getFollowedExams, resolveExam } from "../exams/examService";
import { getMyNotifications } from "../notifications/notificationService";
import { getPersonalizedRecommendations } from "../recommendations/recommendationService";
import { getUserProfile } from "../users/user";
import { FALLBACK_EXAMS } from "../../components/pages/home/landingCatalog";
import { daysUntil } from "../../utils/examAction";
import { hasEligibilityProfile, listEligibleExams } from "../../utils/eligibility";
import { readAssistantProgress } from "../../utils/assistantProfile";
import { readLocalFollows } from "../../utils/localExam";

/** Curated SSC/UPSC/IBPS demo rows — used when API is off or REACT_APP_USE_DEMO_CATALOG=true */
export const shouldUseDemoCatalog = () => process.env.REACT_APP_USE_DEMO_CATALOG === "true";

const FALLBACK_UPDATES = [
  {
    _id: "mock-ssc-date",
    title: "SSC CGL",
    type: "date_change",
    body: "Exam date changed 15 June → 22 June",
    createdAt: "2026-09-10T10:00:00.000Z",
    derived: true,
  },
  {
    _id: "mock-upsc-extend",
    title: "UPSC",
    type: "notification",
    body: "Application deadline extended. Verify the new close date on upsc.gov.in.",
    createdAt: "2026-09-09T08:00:00.000Z",
    derived: true,
  },
  {
    _id: "mock-rrb-city",
    title: "RRB NTPC",
    type: "admit_card",
    body: "Exam city information released",
    createdAt: "2026-09-08T12:00:00.000Z",
    derived: true,
  },
];

const unwrapFollowedIds = (payload) => {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.exams)) return payload.exams;
  return [];
};

export const loadUserEligibilityProfile = async () => {
  const fromApi = localStorage.getItem("accessToken")
    ? await getUserProfile().catch(() => null)
    : null;
  const apiUser = fromApi?.data || fromApi || {};
  const form = readAssistantProgress()?.formData || {};
  return {
    education: apiUser.education || form.education || "",
    state: apiUser.state || form.state || "",
    interests: apiUser.interests?.length ? apiUser.interests : (form.examStreams || []),
    age: apiUser.age || form.age || "",
  };
};

export const getDashboardCatalog = async () => {
  if (shouldUseDemoCatalog()) {
    return { exams: FALLBACK_EXAMS, source: "fallback" };
  }
  try {
    const data = await getAllExams(1, 40);
    if (data.exams?.length) return { exams: data.exams, source: "api" };
  } catch {
    // fall through
  }
  return { exams: FALLBACK_EXAMS, source: "fallback" };
};

export const collectDeadlines = (exams) => {
  const items = [];
  exams.forEach((exam) => {
    const applyDays = daysUntil(exam.dates?.applyEnd);
    const correctionDays = daysUntil(exam.dates?.correctionEnd);
    const examDays = daysUntil(exam.dates?.examDate);

    if (correctionDays !== null && correctionDays >= 0 && correctionDays <= 21) {
      items.push({ exam, days: correctionDays, kind: "Correction window" });
    } else if (applyDays !== null && applyDays >= 0 && applyDays <= 45) {
      items.push({ exam, days: applyDays, kind: "Application closes" });
    } else if (examDays !== null && examDays >= 0 && examDays <= 21) {
      items.push({ exam, days: examDays, kind: "Exam" });
    }
  });
  return items.sort((a, b) => a.days - b.days);
};

export const buildAdmitAndResultsList = (exams) => {
  const released = exams.filter((exam) => exam.status === "admit_card" || exam.status === "result_out");
  const pendingAdmit = exams
    .filter((exam) => !["admit_card", "result_out", "exam_conducted"].includes(exam.status))
    .map((exam) => ({ ...exam, pendingAdmit: true }));
  return [...released, ...pendingAdmit];
};

const buildDashboardUpdates = (exams, notes, followed, source) => {
  const liveUpdates = [
    ...(notes.notifications || []),
    ...flattenExamUpdates(followed),
  ];
  const catalogUpdates = exams
    .filter((exam) => ["notification_out", "admit_card", "result_out", "apply_open"].includes(exam.status))
    .map((exam) => ({
      _id: exam._id || exam.shortTitle,
      title: exam.shortTitle || exam.examName,
      type: exam.status === "result_out" ? "result" : exam.status === "admit_card" ? "admit_card" : "notification",
      body: exam.status === "apply_open"
        ? "Application window is open. Verify on the official site."
        : "Official update published. Verify on the commission website.",
      examId: exam,
      createdAt: exam.dates?.notificationDate || exam.updatedAt,
      derived: true,
    }));

  const uniqueUpdates = [];
  const seen = new Set();
  liveUpdates.forEach((item) => {
    const key = item._id || `${item.title}-${item.type}-${item.createdAt}`;
    if (seen.has(key)) return;
    seen.add(key);
    uniqueUpdates.push(item);
  });

  if (uniqueUpdates.length) return uniqueUpdates;
  if (source === "fallback" || !catalogUpdates.length) return FALLBACK_UPDATES;
  return catalogUpdates;
};

const flattenExamUpdates = (exams) =>
  exams.flatMap((exam) =>
    (exam.updates || []).map((update) => ({
      ...update,
      title: update.title || exam.shortTitle || exam.examName,
      body: update.body || "",
      examId: exam,
      createdAt: update.publishedAt || update.createdAt,
    }))
  ).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

export const loadCommandCenter = async () => {
  const loggedIn = Boolean(localStorage.getItem("accessToken"));
  const [{ exams, source }, recs, notes, followPayload, profile] = await Promise.all([
    getDashboardCatalog(),
    loggedIn
      ? getPersonalizedRecommendations(1, 6).catch(() => ({ exams: [] }))
      : Promise.resolve({ exams: [] }),
    loggedIn
      ? getMyNotifications().catch(() => ({ notifications: [], unreadCount: 0 }))
      : Promise.resolve({ notifications: [], unreadCount: 0 }),
    loggedIn ? getFollowedExams().catch(() => []) : Promise.resolve([]),
    loadUserEligibilityProfile(),
  ]);

  const eligible = listEligibleExams(profile, exams);
  const recList = recs.exams || recs.schemes || [];
  const recommended = recList.length
    ? recList
    : (eligible.length ? eligible : exams).filter((exam) => (
      exam.status === "apply_open" || exam.status === "notification_out"
    )).slice(0, 4);

  const followIds = [...new Set([
    ...unwrapFollowedIds(followPayload).map((item) => (typeof item === "string" ? item : item?._id)),
    ...readLocalFollows(),
  ].filter(Boolean))];

  let followed = [];
  if (followIds.length) {
    const details = await Promise.allSettled(followIds.slice(0, 8).map((id) => resolveExam(id)));
    followed = details.filter((item) => item.status === "fulfilled" && item.value).map((item) => item.value);
  }

  const deadlines = collectDeadlines(exams);
  const admitAndResults = buildAdmitAndResultsList(exams);
  const updates = buildDashboardUpdates(exams, notes, followed, source);

  return {
    source,
    exams,
    profile,
    recommended: recommended.slice(0, 4),
    followed,
    deadlines,
    admitAndResults,
    updates,
    unreadCount: notes.unreadCount || 0,
    snapshot: {
      eligible: hasEligibilityProfile(profile) ? eligible.length : 0,
      hasProfile: hasEligibilityProfile(profile),
      deadlinesSoon: deadlines.length,
      admitCards: exams.filter((exam) => exam.status === "admit_card").length,
      newResults: exams.filter((exam) => exam.status === "result_out").length,
    },
  };
};

export const searchCommandCenter = (exams, query) => {
  const q = query.trim().toLowerCase();
  if (!q) {
    return { exams: [], notifications: [], admitCards: [], results: [] };
  }
  const match = (exam) => (
    `${exam.examName} ${exam.shortTitle} ${exam.board} ${exam.status} ${exam.categories || ""}`.toLowerCase().includes(q)
  );
  const hits = exams.filter(match);
  const wantsAdmit = q.includes("admit");
  const wantsResult = q.includes("result");
  const wantsNote = q.includes("notif");
  return {
    exams: hits.slice(0, 5),
    notifications: (wantsNote
      ? exams.filter((exam) => exam.status === "notification_out" || exam.officialLinks?.notification)
      : hits.filter((exam) => exam.status === "notification_out" || exam.officialLinks?.notification)
    ).slice(0, 4),
    admitCards: (wantsAdmit
      ? exams.filter((exam) => exam.status === "admit_card" || exam.officialLinks?.admitCard)
      : hits.filter((exam) => exam.status === "admit_card" || exam.officialLinks?.admitCard)
    ).slice(0, 4),
    results: (wantsResult
      ? exams.filter((exam) => exam.status === "result_out" || exam.officialLinks?.result)
      : hits.filter((exam) => exam.status === "result_out" || exam.officialLinks?.result)
    ).slice(0, 4),
  };
};

export const searchExamsRemote = async (query) => {
  const q = query.trim();
  if (q.length < 2) return null;
  try {
    const data = await getFilteredExams({ search: q }, 1, 16);
    return data.exams || [];
  } catch {
    return null;
  }
};
