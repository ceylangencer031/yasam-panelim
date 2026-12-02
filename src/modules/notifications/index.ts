export const NOTIFICATIONS_MODULE = {
  id: "notifications",
  name: "Bildirim & Hatırlatma",
  phase: "Faz 6",
} as const;

export { NotificationCenter } from "./components/notification-center";
export {
  useNotifications,
  triggerBrowserNotification,
  type AppNotificationItem,
  type NotificationCategory,
  type NotificationSeverity,
} from "./use-notifications";
