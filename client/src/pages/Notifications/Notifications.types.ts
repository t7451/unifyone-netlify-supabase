export type NotificationType =
  | "info"
  | "success"
  | "warning"
  | "error"
  | "order"
  | "payment"
  | "team"
  | "social"
  | "lead";

export type NotificationDisplayType = NotificationType | "system";

export type DateGroup = "Today" | "Yesterday" | "This Week" | "Older";
