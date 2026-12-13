export const LOCAL_EXAM_PREFIX = "local:";
export const LOCAL_FOLLOWS_KEY = "aspirantpulse_local_follows_v1";

export const isLocalExamId = (id) => String(id || "").startsWith(LOCAL_EXAM_PREFIX);

export const localExamId = (slug) => `${LOCAL_EXAM_PREFIX}${slug}`;

export const readLocalFollows = () => {
  try {
    const raw = localStorage.getItem(LOCAL_FOLLOWS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isLocalExamId) : [];
  } catch {
    return [];
  }
};

export const writeLocalFollows = (ids) => {
  localStorage.setItem(
    LOCAL_FOLLOWS_KEY,
    JSON.stringify([...new Set((ids || []).filter(isLocalExamId))])
  );
};

export const toggleLocalFollow = (examId, wasFollowed) => {
  const current = new Set(readLocalFollows());
  if (wasFollowed) current.delete(examId);
  else current.add(examId);
  writeLocalFollows([...current]);
  return !wasFollowed;
};
