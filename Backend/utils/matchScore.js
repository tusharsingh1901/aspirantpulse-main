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
    const categories = exam.categories || exam.schemeCategory || [];
    return Array.isArray(categories) ? categories : [categories];
};

const categoryOverlapCount = (userInterests, categories) => {
    if (!userInterests?.length || !categories?.length) return 0;
    const normalizedCategories = new Set(categories.map(normalize));
    return userInterests.filter((interest) =>
        normalizedCategories.has(normalize(interest))
    ).length;
};

const educationMeets = (userEducation, required) => {
    if (!required || normalize(required) === "any") return true;
    if (!userEducation) return false;
    return (EDUCATION_RANK[normalize(userEducation)] || 0)
        >= (EDUCATION_RANK[normalize(required)] || 0);
};

/**
 * Weighted match score (0–100) for exam recommendations.
 * category 50 | state 25 | education 15 | board 10
 */
export const computeMatchScore = (user, exam) => {
    if (!user || !exam) return 0;

    let score = 0;
    const categories = examCategories(exam);
    const overlap = categoryOverlapCount(user.interests || [], categories);
    if (overlap >= 2) score += 50;
    else if (overlap === 1) score += 50;

    const userState = normalize(user.state);
    const examState = normalize(exam.state);
    const isCentral = normalize(exam.level) === "central";
    if (isCentral || (userState && userState === examState)) {
        score += 25;
    } else if (!examState) {
        score += 12;
    }

    if (educationMeets(user.education, exam.educationRequired)) {
        score += 15;
    }

    const board = normalize(exam.board);
    const boardAsInterest = (user.interests || []).some((interest) =>
        normalize(interest) === board
    );
    if (boardAsInterest || overlap > 0) {
        score += boardAsInterest ? 10 : 5;
    }

    return Math.min(100, Math.round(score));
};

export const MIN_MATCH_SCORE = 50;

export const attachMatchScores = (user, exams, { minScore = 0 } = {}) =>
    exams
        .map((exam) => ({
            ...exam,
            matchScore: computeMatchScore(user, exam),
        }))
        .filter((exam) => exam.matchScore >= minScore)
        .sort((a, b) => b.matchScore - a.matchScore);
