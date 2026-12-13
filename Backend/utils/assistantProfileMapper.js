const OCCUPATION_TO_INTERESTS = {
    Student: ['Education & Learning'],
    Farmer: ['Agriculture,Rural & Environment'],
    Salaried: ['Skills & Employment'],
    'Self-employed': ['Business & Entrepreneurship'],
    Unemployed: ['Skills & Employment', 'Social welfare & Empowerment'],
    Homemaker: ['Women and Child', 'Social welfare & Empowerment'],
};

const EDUCATION_TO_INTERESTS = {
    'Below 10th': ['Skills & Employment'],
    '10th Pass': ['Education & Learning', 'Skills & Employment'],
    '12th Pass': ['Education & Learning'],
    Graduate: ['Education & Learning'],
    'Post Graduate': ['Education & Learning'],
};

const RESIDENCE_TO_INTERESTS = {
    Rural: ['Agriculture,Rural & Environment'],
    Urban: ['Housing & Shelter', 'Skills & Employment'],
    'Both / Semi-urban': ['Agriculture,Rural & Environment', 'Housing & Shelter'],
};

export const deriveInterestsFromAssistant = ({
    occupation,
    education,
    residence,
    landHolding,
    courseStream,
} = {}) => {
    const interests = new Set();

    (OCCUPATION_TO_INTERESTS[occupation] || []).forEach((i) => interests.add(i));
    (EDUCATION_TO_INTERESTS[education] || []).forEach((i) => interests.add(i));
    (RESIDENCE_TO_INTERESTS[residence] || []).forEach((i) => interests.add(i));
    if (landHolding && landHolding !== 'Landless') {
        interests.add('Agriculture,Rural & Environment');
    }
    if (courseStream) {
        interests.add('Education & Learning');
    }

    return [...interests];
};

export const INCOME_MAP = {
    'Below 1 Lakh': 'EWS',
    '1-3 Lakhs': 'EWS',
    '3-5 Lakhs': 'General',
    '5-10 Lakhs': 'General',
    'Above 10 Lakhs': 'General',
};

export const buildAssistantProfileUpdates = (formData) => {
    const updates = {};

    if (formData.age !== undefined && formData.age !== '') {
        updates.age = Number(formData.age);
    }
    if (formData.gender) {
        updates.gender = formData.gender.toLowerCase();
    }
    if (formData.state) {
        updates.state = formData.state;
    }
    if (formData.incomeGroup) {
        updates.incomeGroup = INCOME_MAP[formData.incomeGroup] || formData.incomeGroup;
    }
    if (formData.education) {
        updates.education = formData.education;
    }
    if (formData.occupation) {
        updates.occupation = formData.occupation;
    }
    if (formData.residence) {
        updates.residence = formData.residence;
    }

    const derived = deriveInterestsFromAssistant(formData);
    if (derived.length > 0) {
        updates.interests = derived;
    }

    return updates;
};
