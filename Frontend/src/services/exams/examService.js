import axios from "axios";
import userAuthenticatedAxiosInstance from "../users/userAuthenticatedAxiosInstance";
import { FALLBACK_EXAMS } from "../../components/pages/home/landingCatalog";
import { isLocalExamId } from "../../utils/localExam";

const BACKEND_URL = (process.env.REACT_APP_BACKEND_URL || "http://localhost:5000").replace(/\/$/, "");

const BACKEND_URL_EXAMS = `${BACKEND_URL}/api/v1/exams`;
const userAxiosInstance = userAuthenticatedAxiosInstance("/api/v1/exams");

const api = axios.create({
  baseURL: BACKEND_URL_EXAMS,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

const parseExamListResponse = (data) => {
  if (typeof data === "string" && data.trim().startsWith("<!")) {
    throw new Error("Backend URL misconfigured: received HTML instead of JSON.");
  }
  if (!data || !Array.isArray(data.exams)) {
    throw new Error(data?.message || "Invalid exams response from server");
  }
  return {
    exams: data.exams,
    totalPages: data.totalPages ?? 1,
    currentPage: data.currentPage ?? 1,
    totalExams: data.totalExams ?? data.exams.length,
  };
};

export const getFilteredExams = async (filters, page = 1, limit = 12) => {
  const params = {
    page,
    limit,
    ...(filters.search && { search: filters.search }),
    ...(filters.examName && { examName: filters.examName }),
    ...(filters.state && { state: filters.state }),
    ...(filters.board && { board: filters.board }),
    ...(filters.level && { level: filters.level }),
    ...(filters.category && { category: filters.category }),
    ...(filters.status && { status: filters.status }),
  };
  const { data } = await api.get("/filtered", { params });
  return parseExamListResponse(data);
};

export const getAllExams = async (page = 1, limit = 12) => {
  const { data } = await api.get("/", { params: { page, limit } });
  return parseExamListResponse(data);
};

export const getExamById = async (id) => {
  const { data } = await api.get(`/${id}`);
  return data;
};

export const findFallbackExam = (id) =>
  FALLBACK_EXAMS.find((exam) => exam._id === id) || null;

export const resolveExam = async (id) => {
  if (isLocalExamId(id)) {
    const exam = findFallbackExam(id);
    if (!exam) throw new Error("Exam not found");
    return exam;
  }
  try {
    return await getExamById(id);
  } catch (error) {
    const exam = findFallbackExam(id);
    if (exam) return exam;
    throw error;
  }
};

export const getExamStats = async () => {
  const { data } = await api.get("/stats");
  return data;
};

export const followExam = async (examId) => {
  const response = await userAxiosInstance.post("/follow", { examId });
  return response.data;
};

export const unfollowExam = async (examId) => {
  const response = await userAxiosInstance.delete(`/follow/${examId}`);
  return response.data;
};

export const getFollowedExams = async () => {
  const response = await userAxiosInstance.get("/following");
  return response.data;
};
