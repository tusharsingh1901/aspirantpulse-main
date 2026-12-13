import { getRelevantFields } from './assistantSteps';

const SCHEME_HINTS = {
  Student: [
    { name: 'National Scholarship Portal', category: 'education' },
    { name: 'Post Matric Scholarship', category: 'education' },
  ],
  Farmer: [
    { name: 'PM-KISAN', category: 'agriculture' },
    { name: 'Kisan Credit Card', category: 'agriculture' },
  ],
  Salaried: [
    { name: 'EPFO Pension Scheme', category: 'employment' },
    { name: 'Skill India Mission', category: 'employment' },
  ],
  'Self-employed': [
    { name: 'Startup India Seed Fund', category: 'employment' },
    { name: 'PM SVANidhi', category: 'employment' },
  ],
  Unemployed: [
    { name: 'MGNREGA', category: 'welfare' },
    { name: 'Skill Development Scheme', category: 'employment' },
  ],
  Homemaker: [
    { name: 'Beti Bachao Beti Padhao', category: 'welfare' },
    { name: 'PM Matru Vandana Yojana', category: 'welfare' },
  ],
};

const STATE_HINTS = {
  Karnataka: [{ name: 'Karnataka State Scholarship', category: 'education' }],
  Maharashtra: [{ name: 'Maharashtra Skill Development', category: 'employment' }],
  'Uttar Pradesh': [{ name: 'UP Farmer Welfare Scheme', category: 'agriculture' }],
  Bihar: [{ name: 'Bihar Student Credit Card', category: 'education' }],
};

const CATEGORY_DEFS = [
  { id: 'education', labelKey: 'cat_education' },
  { id: 'employment', labelKey: 'cat_employment' },
  { id: 'agriculture', labelKey: 'cat_agriculture' },
  { id: 'welfare', labelKey: 'cat_welfare' },
];

/** Tip text once the current step is complete (English fallbacks; UI may override via i18n). */
export const STEP_TIPS = {
  about: (data) => {
    if (data.state) {
      return `Central exams plus ${data.state} state PSC / police notifications will be prioritised.`;
    }
    return null;
  },
  prep: (data) => {
    if (data.examStreams?.length) {
      return `We will match exams in ${data.examStreams.join(", ")} against your education level.`;
    }
    return null;
  },
  education: (data) => {
    if (data.percentage?.includes('Above 90') || data.percentage?.includes('75–90')) {
      return 'Strong marks open merit scholarships and competitive education schemes.';
    }
    if (data.courseStream) {
      return `Your ${data.courseStream} stream helps match subject-specific scholarships and skill programs.`;
    }
    if (data.education?.includes('Graduate')) {
      return 'Graduate-level schemes include scholarships, skill certifications, and employment programs.';
    }
    if (data.education) return 'Your education level opens specific learning and skill development schemes.';
    return null;
  },
  farming: (data) => {
    if (data.landHolding && data.landHolding !== 'Landless') {
      return 'Land details unlock PM-KISAN, soil health, and irrigation support schemes.';
    }
    if (data.cropType) {
      return `${data.cropType} farmers often qualify for crop-specific insurance and support schemes.`;
    }
    if (data.residence === 'Rural') {
      return 'Rural farming households often qualify for both agri income support and rural employment schemes.';
    }
    return null;
  },
  work: (data) => {
    if (data.businessType) {
      return 'Business type helps match credit, skill, and market-support schemes for self-employed workers.';
    }
    if (data.incomeGroup?.includes('Below') || data.incomeGroup?.includes('1-3')) {
      return 'Your income range qualifies for EWS-linked subsidies and many welfare schemes.';
    }
    if (data.incomeGroup) return 'Income data helps filter schemes with economic eligibility criteria.';
    return null;
  },
  household: (data) => {
    if (data.hasChildren === 'Yes') {
      return 'Child age details unlock nutrition, education, and maternal welfare schemes.';
    }
    if (data.lookingFor) {
      return 'Knowing what you are looking for helps prioritise jobs, skills, or self-employment schemes.';
    }
    if (data.residence === 'Rural') return 'Rural residence unlocks housing, employment, and welfare schemes.';
    if (data.residence === 'Urban') return 'Urban schemes include housing, skill, and municipal welfare programs.';
    return null;
  },
  details: (data) => STEP_TIPS.work(data),
  review: () => "Your profile is ready. Tap Find My Exams to see matching notifications and dates.",
};

const scoreCategories = (formData) => {
  // Start at 0 — bars should stay empty until the user answers something
  const scores = {
    education: 0,
    employment: 0,
    agriculture: 0,
    welfare: 0,
  };

  if (formData.occupation === 'Student') {
    scores.education += 35;
    scores.employment += 10;
  } else if (formData.occupation === 'Farmer') {
    scores.agriculture += 40;
    scores.welfare += 10;
  } else if (formData.occupation === 'Salaried' || formData.occupation === 'Self-employed') {
    scores.employment += 35;
    scores.welfare += 8;
  } else if (formData.occupation === 'Unemployed') {
    scores.employment += 28;
    scores.welfare += 20;
  } else if (formData.occupation === 'Homemaker') {
    scores.welfare += 32;
    scores.education += 8;
  }

  if (formData.education) scores.education += 18;
  if (formData.courseStream) scores.education += 10;
  if (formData.percentage) scores.education += 8;
  if (formData.currentlyEnrolled === 'Yes') scores.education += 6;
  if (formData.incomeGroup) {
    scores.welfare += 14;
    if (formData.incomeGroup.includes('Below') || formData.incomeGroup.includes('1-3')) {
      scores.welfare += 12;
    }
  }
  if (formData.residence === 'Rural') {
    scores.agriculture += 12;
    scores.welfare += 8;
  }
  if (formData.residence === 'Urban') scores.employment += 10;
  if (formData.landHolding && formData.landHolding !== 'Landless') scores.agriculture += 20;
  if (formData.irrigation && formData.irrigation !== 'Not applicable') scores.agriculture += 10;
  if (formData.cropType) scores.agriculture += 8;
  if (formData.farmerCategory) scores.agriculture += 6;
  if (formData.employmentSector || formData.businessType) scores.employment += 10;
  if (formData.workExperience && formData.workExperience !== 'None') scores.employment += 8;
  if (formData.lookingFor) scores.employment += 8;
  if (formData.hasChildren === 'Yes') scores.welfare += 12;
  if (formData.childAgeGroup) scores.welfare += 6;
  if (formData.gender === 'Female') scores.welfare += 10;
  if (formData.age) {
    const age = Number(formData.age);
    if (age < 25) scores.education += 8;
    if (age >= 60) scores.welfare += 12;
  }

  return CATEGORY_DEFS.map((cat) => ({
    ...cat,
    score: Math.min(96, scores[cat.id] || 0),
  }));
};

const estimateSchemeCount = (formData, fillRatio) => {
  // Start wide; each answered field narrows the pool.
  let estimate = 220;
  if (formData.age) estimate -= 18;
  if (formData.gender) estimate -= 14;
  if (formData.state) estimate -= 35;
  if (formData.occupation) estimate -= 40;
  if (formData.education) estimate -= 16;
  if (formData.courseStream) estimate -= 10;
  if (formData.percentage) estimate -= 8;
  if (formData.incomeGroup) estimate -= 20;
  if (formData.residence) estimate -= 14;
  if (formData.landHolding) estimate -= 12;
  if (formData.irrigation) estimate -= 8;
  if (formData.cropType || formData.businessType || formData.lookingFor) estimate -= 8;
  if (formData.hasChildren || formData.seekingBenefits) estimate -= 6;
  estimate -= Math.round(fillRatio * 20);
  return Math.max(12, Math.round(estimate));
};

const earlyStatus = (formData, filledCount) => {
  if (filledCount === 0) {
    return { key: 'status_empty' };
  }
  if (formData.occupation && formData.state) {
    return {
      key: 'status_occ_state',
      params: { occupation: formData.occupation, state: formData.state },
    };
  }
  if (formData.occupation) {
    return { key: 'status_occupation', params: { occupation: formData.occupation } };
  }
  if (formData.state) {
    return { key: 'status_state', params: { state: formData.state } };
  }
  if (formData.age) {
    return { key: 'status_age' };
  }
  return { key: 'status_continue' };
};

export const getLiveInsights = (formData, currentStep, totalSteps = 3) => {
  const fields = getRelevantFields(formData);
  const filled = fields.filter((f) => formData[f]);
  const fillRatio = filled.length / Math.max(fields.length, 1);
  const stepBoost = totalSteps > 1 ? currentStep / (totalSteps - 1) : 0;
  const confidence = Math.min(94, Math.round(14 + fillRatio * 62 + stepBoost * 14));

  const previews = new Map();
  (SCHEME_HINTS[formData.occupation] || []).forEach((s) => previews.set(s.name, s));
  (STATE_HINTS[formData.state] || []).forEach((s) => previews.set(s.name, s));

  if (formData.education?.includes('Graduate') || formData.education?.includes('12th')) {
    previews.set('National Scholarship Portal', {
      name: 'National Scholarship Portal',
      category: 'education',
    });
  }
  if (formData.percentage?.includes('Above 90') || formData.percentage?.includes('75–90')) {
    previews.set('Merit Scholarship', { name: 'Merit Scholarship', category: 'education' });
  }
  if (formData.incomeGroup?.includes('Below') || formData.incomeGroup?.includes('1-3')) {
    previews.set('PM Jan Dhan Yojana', { name: 'PM Jan Dhan Yojana', category: 'welfare' });
  }
  if (formData.residence === 'Rural' || formData.occupation === 'Farmer') {
    previews.set('PMAY-Gramin', { name: 'PMAY-Gramin', category: 'welfare' });
  }
  if (formData.landHolding && formData.landHolding !== 'Landless') {
    previews.set('PM-KISAN', { name: 'PM-KISAN', category: 'agriculture' });
  }
  if (formData.hasChildren === 'Yes') {
    previews.set('PM Matru Vandana Yojana', { name: 'PM Matru Vandana Yojana', category: 'welfare' });
  }
  if (formData.lookingFor === 'Skill training' || formData.seekingBenefits === 'Skill training') {
    previews.set('Skill India Mission', { name: 'Skill India Mission', category: 'employment' });
  }

  const schemes = [...previews.values()].slice(0, 4).map((s, i) => ({
    ...s,
    match: Math.min(94, confidence - i * 4 + 3),
  }));

  const categories = scoreCategories(formData);
  const estimatedSchemes = estimateSchemeCount(formData, fillRatio);

  return {
    confidence,
    schemes,
    categories,
    estimatedSchemes,
    filledCount: filled.length,
    totalFields: fields.length,
    status: earlyStatus(formData, filled.length),
  };
};
