import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import {
  removeNotification,
  type AppNotification,
} from "../../features/notifications/notificationSlice";

const typeStyles: Record<AppNotification["type"], string> = {
  info: "border-sky-700 bg-sky-950/90 text-sky-200",
  success: "border-emerald-700 bg-emerald-950/90 text-emerald-200",
  warning: "border-amber-700 bg-amber-950/90 text-amber-200",
  error: "border-rose-700 bg-rose-950/90 text-rose-200",
};

const AUTO_DISMISS_MS = 5000;

function Toast({ notification }: { notification: AppNotification }) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const timer = setTimeout(() => {
      dispatch(removeNotification(notification.id));
    }, AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [notification.id, dispatch]);

  return (
    <div
      className={`flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-lg text-sm font-medium animate-in ${typeStyles[notification.type]}`}
    >
      <span className="flex-1">{notification.message}</span>
      <button
        onClick={() => dispatch(removeNotification(notification.id))}
        className="shrink-0 opacity-60 hover:opacity-100 transition"
        aria-label="Dismiss notification"
      >
        ✕
      </button>
    </div>
  );
}

export default function NotificationCenter() {
  const notifications = useAppSelector((state) => state.notifications.items);

  if (notifications.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 w-80 max-w-[calc(100vw-3rem)]">
      {notifications.map((n) => (
        <Toast key={n.id} notification={n} />
      ))}
    </div>
  );
}
