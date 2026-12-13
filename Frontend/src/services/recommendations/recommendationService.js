import userAuthenticatedAxiosInstance from "../users/userAuthenticatedAxiosInstance";

const userAxiosInstance = userAuthenticatedAxiosInstance('/api/v1/recommendations');

export const getPersonalizedRecommendations = async (page = 1, limit = 16) => {
    try {
        const response = await userAxiosInstance.get('/personalized', {
            params: { page, limit },
            withCredentials: true, // Ensure credentials (cookies) are sent
            // headers: {
            //     'Content-Type': 'application/json',
            //     'Authorization': `Bearer ${localStorage.getItem('accessToken')}` // Include JWT token
            // }
        });

        const payload = response.data.data || {};
        const exams = payload.exams || payload.schemes || [];
        return {
            exams,
            schemes: exams,
            totalPages: payload.totalPages,
            currentPage: payload.currentPage,
            totalExams: payload.totalExams ?? payload.totalSchemes,
            totalSchemes: payload.totalExams ?? payload.totalSchemes
        };
    } catch (error) {
        throw error; // Ensure the error is thrown to be handled in the calling code
    }
};
