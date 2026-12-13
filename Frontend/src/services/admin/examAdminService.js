import userAuthenticatedAxiosInstance from "../users/userAuthenticatedAxiosInstance";

const userAxiosInstance = userAuthenticatedAxiosInstance("/api/v1/exams");

export const listAdminExams = async (page = 1, limit = 20) => {
  const { data } = await userAxiosInstance.get("/admin", { params: { page, limit } });
  return data;
};

export const createExam = async (payload) => {
  const { data } = await userAxiosInstance.post("/", payload);
  return data;
};

export const updateExam = async (id, payload) => {
  const { data } = await userAxiosInstance.put(`/${id}`, payload);
  return data;
};

export const publishExamUpdate = async (id, payload) => {
  const { data } = await userAxiosInstance.post(`/${id}/updates`, payload);
  return data;
};
