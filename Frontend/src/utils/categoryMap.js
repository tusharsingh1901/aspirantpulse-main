// Maps home page short names to exam category / board filters
export const CATEGORY_MAP = {
  Education: "Civil Services",
  Housing: "Banking",
  Agriculture: "Railways",
  "Women Empowerment": "Teaching",
  "Social Welfare": "Defence",
  "Skill Development": "Police",
  Business: "Engineering",
  Civil: "Civil Services",
};

export const resolveCategory = (cat) => CATEGORY_MAP[cat] || cat;
