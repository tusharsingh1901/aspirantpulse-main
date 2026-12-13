import axios from "axios";

const refreshAccessToken = async () => {
    const base = (process.env.REACT_APP_BACKEND_URL || "http://localhost:5000").replace(/\/$/, "");
    const BACKEND_URL = `${base}/api/v1/users/refresh-access-token`;
    const token = localStorage.getItem("accessToken");

    try {
        const response = await axios.get(BACKEND_URL, {
            withCredentials: true,
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const newToken = response.data?.data?.accessToken;
        if (newToken) {
            localStorage.setItem("accessToken", newToken);
            return newToken;
        }
    } catch (error) {
        console.error("Error refreshing access token:", error);
        localStorage.removeItem("accessToken");
    }

    return null;
};


export default refreshAccessToken;