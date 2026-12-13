import axios from "axios";
import refreshAccessToken from "./refreshAccessToken";

const BACKEND_URL = (process.env.REACT_APP_BACKEND_URL || "http://localhost:5000").replace(/\/$/, "");

let refreshInFlight = null;

const refreshOnce = () => {
    if (!refreshInFlight) {
        refreshInFlight = refreshAccessToken().finally(() => {
            refreshInFlight = null;
        });
    }
    return refreshInFlight;
};

const endSession = () => {
    localStorage.removeItem("accessToken");
    window.dispatchEvent(new Event("auth:logout"));
};

const createAxiosInstance = (endpoint, setIsUserLoggedIn) => {
    const axiosInstance = axios.create({
        baseURL: `${BACKEND_URL}${endpoint}`,
        withCredentials: true,
    });

    // Always attach latest token from localStorage (login stores it there)
    axiosInstance.interceptors.request.use((config) => {
        const token = localStorage.getItem("accessToken");
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    });

    axiosInstance.interceptors.response.use(
        (response) => response,
        async (error) => {
            const originalRequest = error.config;
            const message = error.response?.data?.message;
            const canRefresh = message === "JWT_ACCESS_TOKEN_EXPIRY" && Boolean(localStorage.getItem("accessToken"));

            if (error.response?.status === 403 && canRefresh && !originalRequest._retry) {
                originalRequest._retry = true;
                const newAccessToken = await refreshOnce();
                if (newAccessToken) {
                    originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
                    return axiosInstance.request(originalRequest);
                }
                endSession();
            } else if (error.response?.status === 403 && message === "JWT_ACCESS_TOKEN_INVALID") {
                endSession();
            }

            return Promise.reject(error);
        }
    );

    return axiosInstance;
};

export default createAxiosInstance;
