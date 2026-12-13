import userAuthenticatedAxiosInstance from "../users/userAuthenticatedAxiosInstance";

const userAxiosInstance = userAuthenticatedAxiosInstance("/api/v1/notifications");

export const getMyNotifications = async () => {
  const { data } = await userAxiosInstance.get("/");
  return data;
};

export const markNotificationRead = async (id) => {
  const { data } = await userAxiosInstance.patch(`/${id}/read`);
  return data;
};

export const markAllNotificationsRead = async () => {
  const { data } = await userAxiosInstance.post("/read-all");
  return data;
};
