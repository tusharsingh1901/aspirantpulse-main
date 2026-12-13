import { jwtDecode } from "jwt-decode";

export const buildAssistantProfilePayload = (formData) => {
  const payload = {};

  if (formData.age !== undefined && formData.age !== "") {
    payload.age = Number(formData.age);
  }
  if (formData.gender) {
    payload.gender = formData.gender.toLowerCase();
  }
  if (formData.state) {
    payload.state = formData.state;
  }
  if (formData.education) {
    payload.education = formData.education;
  }
  if (Array.isArray(formData.examStreams) && formData.examStreams.length) {
    payload.interests = formData.examStreams;
  }

  return payload;
};

export const ASSISTANT_RESULTS_KEY = "aspirantpulse_assistant_results_v1";
export const ASSISTANT_PROGRESS_PREFIX = "aspirantpulse_assistant_progress_v1";
const LEGACY_PROGRESS_KEYS = [
  "sahaj_assistant_progress_v3",
  "sahaj_assistant_progress",
  "sahaj_assistant_results_v2",
];

export const getAssistantUserId = () => {
  try {
    const token = localStorage.getItem("accessToken");
    if (!token) return null;
    const decoded = jwtDecode(token);
    return decoded?._id || decoded?.id || decoded?.email || null;
  } catch {
    return null;
  }
};

export const getAssistantProgressKey = (userId = getAssistantUserId()) => {
  if (!userId) return null;
  return `${ASSISTANT_PROGRESS_PREFIX}:${userId}`;
};

export const getAssistantResultsKey = (userId = getAssistantUserId()) => {
  if (!userId) return null;
  return `${ASSISTANT_RESULTS_KEY}:${userId}`;
};

export const readAssistantProgress = (userId = getAssistantUserId()) => {
  const key = getAssistantProgressKey(userId);
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.userId && parsed.userId !== userId) return null;
    return parsed;
  } catch {
    return null;
  }
};

export const writeAssistantProgress = (currentStep, formData, userId = getAssistantUserId()) => {
  const key = getAssistantProgressKey(userId);
  if (!key || !userId) return;
  localStorage.setItem(
    key,
    JSON.stringify({ userId, currentStep, formData, savedAt: Date.now() })
  );
  LEGACY_PROGRESS_KEYS.forEach((legacyKey) => localStorage.removeItem(legacyKey));
};

export const clearAssistantProgress = (userId = getAssistantUserId()) => {
  const key = getAssistantProgressKey(userId);
  if (key) localStorage.removeItem(key);
  LEGACY_PROGRESS_KEYS.forEach((legacyKey) => localStorage.removeItem(legacyKey));
};

export const storeAssistantResults = (data, userId = getAssistantUserId()) => {
  const key = getAssistantResultsKey(userId);
  if (!key || !userId) return;
  sessionStorage.setItem(key, JSON.stringify({
    ...data,
    exams: data.exams || data.schemes || [],
    schemes: data.exams || data.schemes || [],
    userId,
    savedAt: Date.now(),
  }));
  sessionStorage.removeItem(ASSISTANT_RESULTS_KEY);
};

export const readAssistantResults = (userId = getAssistantUserId()) => {
  try {
    const key = getAssistantResultsKey(userId);
    if (!key) return null;
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.userId && userId && parsed.userId !== userId) {
      sessionStorage.removeItem(key);
      return null;
    }
    if (Date.now() - (parsed.savedAt || 0) > 30 * 60 * 1000) {
      sessionStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

export const clearAssistantResults = (userId = getAssistantUserId()) => {
  const key = getAssistantResultsKey(userId);
  if (key) sessionStorage.removeItem(key);
  sessionStorage.removeItem(ASSISTANT_RESULTS_KEY);
};

export const clearAssistantSession = () => {
  const userId = getAssistantUserId();
  clearAssistantResults(userId);
  LEGACY_PROGRESS_KEYS.forEach((legacyKey) => localStorage.removeItem(legacyKey));
};
