import { EXAM_CATEGORIES, INDIAN_STATES } from "./examConstants";

export const ABOUT_FIELDS = ["age", "gender", "state"];
export const PREP_FIELDS = ["examStreams", "education"];
export const BRANCH_FIELDS = [...PREP_FIELDS];

export const getVisibleFields = (step) => {
  if (!step || step.id === "review") return [];
  return [...(step.fields || [])];
};

export const buildSteps = () => [
  {
    id: "about",
    labelKey: "step_about",
    subtitleKey: "step_about_sub",
    fields: ABOUT_FIELDS,
    whyKey: "why_about",
    promptKey: "prompt_about",
  },
  {
    id: "prep",
    labelKey: "step_prep",
    subtitleKey: "step_prep_sub",
    fields: PREP_FIELDS,
    whyKey: "why_prep",
    promptKey: "prompt_prep",
  },
  {
    id: "review",
    labelKey: "step_review",
    subtitleKey: "step_review_sub",
    fields: [],
    whyKey: "why_review",
    promptKey: "prompt_review",
  },
];

export const getRelevantFields = () => [...ABOUT_FIELDS, ...PREP_FIELDS];

export const FIELD_ICON_KEYS = {
  age: "calendar",
  gender: "users",
  state: "map",
  education: "graduation",
  examStreams: "target",
};

export const SELECT_OPTION_VALUES = {
  gender: ["Male", "Female", "Other"],
  education: ["Below 10th", "10th Pass", "12th Pass", "Graduate", "Post Graduate"],
  state: INDIAN_STATES,
  examStreams: EXAM_CATEGORIES,
};

export const getSelectOptions = (field) => SELECT_OPTION_VALUES[field] || [];

export const pruneFormFields = (formData) => {
  const keep = new Set(getRelevantFields());
  const next = {};
  Object.entries(formData || {}).forEach(([key, value]) => {
    if (keep.has(key)) next[key] = value;
  });
  return next;
};

export const pruneFormForOccupation = (formData) => pruneFormFields(formData);

export const FIELD_TYPES = {
  age: "number",
  gender: "select",
  education: "select",
  state: "select",
  examStreams: "multiselect",
};

export const REVIEW_FIELD_ORDER = ["age", "gender", "state", "education", "examStreams"];
