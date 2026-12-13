import masterTemplate from "../masterJson.js";

const recruitmentTemplate = masterTemplate.recruitments[0];
const postTemplate = recruitmentTemplate.posts[0];

export const getRecruitmentTemplate = () => structuredClone(recruitmentTemplate);
export const getPostTemplate = () => structuredClone(postTemplate);

const isPlainObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/**
 * Keeps only keys present in template; nested structure follows masterJson.js.
 */
export const filterToMasterShape = (value, template) => {
  if (template === null || template === undefined) {
    return value === undefined ? null : value;
  }

  if (Array.isArray(template)) {
    if (!Array.isArray(value)) return [];
    const itemTemplate = template[0];
    if (itemTemplate === undefined || itemTemplate === null) {
      return value;
    }
    return value.map((item) => filterToMasterShape(item, itemTemplate));
  }

  if (isPlainObject(template)) {
    const result = {};
    for (const key of Object.keys(template)) {
      if (value && Object.prototype.hasOwnProperty.call(value, key)) {
        result[key] = filterToMasterShape(value[key], template[key]);
      } else {
        result[key] = filterToMasterShape(undefined, template[key]);
      }
    }
    return result;
  }

  return value === undefined ? null : value;
};

export const shapeRecruitment = (draft) =>
  filterToMasterShape(draft, recruitmentTemplate);

export const shapePost = (draft) => filterToMasterShape(draft, postTemplate);
