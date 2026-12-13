import axios from "axios";
import userAuthenticatedAxiosInstance from "../users/userAuthenticatedAxiosInstance";
import { getAppLocale } from "../../utils/localeFormat";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

if (!BACKEND_URL) {
    console.error(
        'REACT_APP_BACKEND_URL is not set. Add it in Render → Static Site → Environment, then Clear build cache & deploy.'
    );
}

const BACKEND_URLV2 = `${BACKEND_URL}/api/v2/schemes`;

const parseSchemeListResponse = (data) => {
    if (typeof data === 'string' && data.trim().startsWith('<!')) {
        throw new Error(
            'Backend URL misconfigured: received HTML instead of JSON. Set REACT_APP_BACKEND_URL=https://getsahaj-backend.onrender.com on Render, then Clear build cache & deploy.'
        );
    }
    if (!data || !Array.isArray(data.schemes)) {
        throw new Error(data?.message || 'Invalid schemes response from server');
    }
    return {
        schemes: data.schemes,
        totalPages: data.totalPages ?? 1,
        currentPage: data.currentPage ?? 1,
        totalSchemes: data.totalSchemes ?? data.schemes.length,
    };
};
const userAxiosInstance = userAuthenticatedAxiosInstance('/api/v2/schemes');

// Create axios instance with default config
const api = axios.create({
    baseURL: BACKEND_URLV2,
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json'
    }
});

/** Locale query for public scheme APIs (reviewed Hindi only when lang=hi). */
const withLocaleParams = (params = {}) => {
    const lang = getAppLocale();
    return {
        ...params,
        lang,
        ...(lang !== 'en' ? { reviewedOnly: 'true' } : {}),
    };
};

export const getFilteredSchemes = async (filters, page = 1, limit = 12) => {
    try {
        const params = withLocaleParams({
            page,
            limit,
            ...(filters.search && { search: filters.search }),
            ...(filters.schemeName && { schemeName: filters.schemeName }),
            ...(filters.openDate && { openDate: filters.openDate }),
            ...(filters.closeDate && { closeDate: filters.closeDate }),
            ...(filters.state && { state: filters.state }),
            ...(filters.nodalMinistryName && { nodalMinistryName: filters.nodalMinistryName }),
            ...(filters.level && { level: filters.level }),
            ...(filters.category && { category: filters.category }),
            ...(filters.gender && { gender: filters.gender }),
            ...(filters.incomeGroup && { incomeGroup: filters.incomeGroup })
        });

        const { data } = await api.get('/get-filtered-schemes', { params });
        return parseSchemeListResponse(data);
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const getAllSchemes = async (page = 1, limit = 12) => {
    try {
        const { data } = await api.get('/get-all-schemes', {
            params: withLocaleParams({ page, limit })
        });
        return parseSchemeListResponse(data);
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const getSchemeById = async (id) => {
    try {
        const { data } = await api.get(`/get-scheme-by-id/${id}`, {
            params: withLocaleParams(),
        });
        return data;
    } catch (error) {
        throw error.response?.data || error.message;
    }
};

export const saveFavoriteSchemes = async (schemeId) => {
    const response = await userAxiosInstance.post('/save-favorite-schemes', { schemeId });
    return response.data;
};

export const removeFavoriteSchemes = async (schemeId) => {
    const response = await userAxiosInstance.delete(`/remove-favorite-schemes/${schemeId}`);
    return response.data;
};

export const getFavoriteSchemes = async () => {
    const response = await userAxiosInstance.get('/get-favorite-schemes');
    return response.data;
};
