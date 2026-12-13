const normalize = (value) => (value || "").toString().toLowerCase().trim();

const EDUCATION_RANK = {
  "below 10th": 1,
  "10th pass": 2,
  "12th pass": 3,
  graduate: 4,
  "post graduate": 5,
  any: 0,
};

const examCategories = (exam) => {
  const categories = exam.categories || [];
  return Array.isArray(categories) ? categories : [categories];
};

export const educationMeets = (userEducation, required) => {
  if (!required || normalize(required) === "any") return true;
  if (!userEducation) return false;
  return (EDUCATION_RANK[normalize(userEducation)] || 0)
    >= (EDUCATION_RANK[normalize(required)] || 0);
};

export const hasEligibilityProfile = (profile) => Boolean(
  profile?.education || profile?.state || profile?.interests?.length
);

export const isEligibleExam = (profile, exam) => {
  if (!exam) return false;
  if (!educationMeets(profile?.education, exam.educationRequired)) return false;

  const userState = normalize(profile?.state);
  const examState = normalize(exam.state);
  const isCentral = normalize(exam.level) === "central" || !exam.level;
  if (isCentral || !examState) return true;
  return Boolean(userState && userState === examState);
};

export const computeMatchScore = (user, exam) => {
  if (!user || !exam) return 0;

  let score = 0;
  const categories = examCategories(exam);
  const interests = user.interests || [];
  const overlap = interests.filter((interest) =>
    categories.map(normalize).includes(normalize(interest))
  ).length;

  if (overlap >= 1) score += 50;

  const userState = normalize(user.state);
  const examState = normalize(exam.state);
  const isCentral = normalize(exam.level) === "central";
  if (isCentral || (userState && userState === examState)) score += 25;
  else if (!examState) score += 12;

  if (educationMeets(user.education, exam.educationRequired)) score += 15;

  const board = normalize(exam.board);
  if (interests.some((interest) => normalize(interest) === board)) score += 10;
  else if (overlap > 0) score += 5;

  return Math.min(100, Math.round(score));
};

export const listEligibleExams = (profile, exams) =>
  (exams || [])
    .filter((exam) => isEligibleExam(profile, exam))
    .map((exam) => ({ ...exam, matchScore: computeMatchScore(profile, exam) }))
    .sort((a, b) => b.matchScore - a.matchScore);
