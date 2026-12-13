import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../../services/notifications/notificationService";
import { Button } from "../../ui";
import { formatDate } from "../../../utils/localeFormat";
import { UPDATE_TYPE_LABELS } from "../../../utils/examConstants";
import { CardSkeleton } from "../dashboard/SectionState";

const Alerts = () => {
  const { t } = useTranslation();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      setLoading(true);
      const data = await getMyNotifications();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRead = async (id) => {
    await markNotificationRead(id);
    setNotifications((prev) => prev.map((item) => (
      item._id === id ? { ...item, read: true } : item
    )));
    setUnreadCount((count) => Math.max(0, count - 1));
  };

  const handleReadAll = async () => {
    await markAllNotificationsRead();
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
    setUnreadCount(0);
  };

  return (
    <div className="dash-page max-w-[880px] space-y-6">
      <header className="pb-6 border-b border-rule flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-ink">{t("alerts.title")}</h1>
          <p className="text-base text-ink-2 mt-2">{t("alerts.subtitle", { count: unreadCount })}</p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" type="button" onClick={handleReadAll}>
            {t("alerts.mark_all")}
          </Button>
        )}
      </header>

      {loading && (
        <div role="status" aria-live="polite">
          <span className="sr-only">Loading alerts</span>
          <CardSkeleton rows={4} className="h-20" />
        </div>
      )}

      {!loading && notifications.length === 0 && (
        <div className="card p-6 sm:p-8 max-w-[560px]">
          <h2 className="text-lg font-semibold text-ink">{t("alerts.empty_title")}</h2>
          <p className="text-base text-ink-2 mt-1">{t("alerts.empty_body")}</p>
          <Link to="/exams" className="btn btn--ink mt-5">{t("following.browse")}</Link>
        </div>
      )}

      {!loading && notifications.length > 0 && (
        <ul className="card overflow-hidden">
          {notifications.map((item) => (
            <li
              key={item._id}
              className={`relative px-4 py-4 border-t border-rule first:border-t-0 ${item.read ? "" : "bg-paper-2"}`}
            >
              {!item.read && <span className="absolute left-0 inset-y-0 w-[3px] bg-ink" aria-hidden />}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="tag">{UPDATE_TYPE_LABELS[item.type] || item.type}</span>
                    <time className="fig text-sm text-muted" dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
                    {!item.read && <span className="text-sm font-medium text-ink">Unread</span>}
                  </div>
                  <p className="text-base font-medium text-ink mt-2">{item.title}</p>
                  {item.body && <p className="text-sm text-ink-2 mt-1 max-w-[68ch]">{item.body}</p>}
                  {item.examId?._id && (
                    <Link to={`/exam/${item.examId._id}`} className="link text-sm mt-2 inline-block">
                      {item.examId.examName || t("alerts.view_exam")}
                    </Link>
                  )}
                </div>
                {!item.read && (
                  <Button variant="outline" size="sm" type="button" className="shrink-0" onClick={() => handleRead(item._id)}>
                    {t("alerts.mark_read")}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default Alerts;
