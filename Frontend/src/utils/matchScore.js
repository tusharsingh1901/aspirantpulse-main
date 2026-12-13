import { readAssistantResults } from './assistantProfile';

export const getMatchPercent = (schemeId, index = 0) => {
  if (schemeId) {
    const cached = readAssistantResults();
    const fromCache = (cached?.exams || cached?.schemes || []).find(
      (scheme) => String(scheme._id) === String(schemeId)
    );
    if (fromCache?.matchScore != null) {
      return fromCache.matchScore;
    }
  }

  if (!schemeId) return 75 + (index % 5) * 4;
  let hash = 0;
  for (let i = 0; i < schemeId.length; i++) {
    hash = schemeId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return 65 + Math.abs(hash % 34);
};
