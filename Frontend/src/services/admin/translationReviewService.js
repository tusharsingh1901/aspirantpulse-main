import userAuthenticatedAxiosInstance from '../users/userAuthenticatedAxiosInstance';

const api = userAuthenticatedAxiosInstance('/api/v2/schemes');

export const fetchTranslationStats = async () => {
  const { data } = await api.get('/translations/stats');
  return data;
};

export const fetchTranslations = async ({ status = 'pending', page = 1, limit = 20 } = {}) => {
  const { data } = await api.get('/translations', {
    params: { status, page, limit },
  });
  return data;
};

export const fetchTranslationById = async (id) => {
  const { data } = await api.get(`/translations/${id}`);
  return data;
};

export const saveHindiTranslation = async (id, fields, markReviewed = false) => {
  const { data } = await api.put(`/translations/${id}`, { fields, markReviewed });
  return data;
};

export const markReviewed = async (id) => {
  const { data } = await api.post(`/translations/${id}/review`);
  return data;
};

export const retranslate = async (id, { field, force = true } = {}) => {
  const { data } = await api.post(`/translations/${id}/retranslate`, { field, force });
  return data;
};
