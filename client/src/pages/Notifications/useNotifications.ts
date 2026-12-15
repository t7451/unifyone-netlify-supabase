import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { getDateGroup } from "./Notifications.utils";
import type { DateGroup, NotificationType } from "./Notifications.types";

// ── NotificationList data + mutations ─────────────────────────────────────────
export function useNotificationList() {
  const utils = trpc.useUtils();
  const listQuery = trpc.notifications.list.useQuery({
    limit: 50,
  });
  const { data: notifs = [], isLoading, error, refetch } = listQuery;
  const { data: unread } = trpc.notifications.unreadCount.useQuery();

  const markRead = trpc.notifications.markRead.useMutation({
    onError: error =>
      toast.error(error.message || "Notification action failed. Try again."),
    onSuccess: () => {
      utils.notifications.list.invalidate();
      utils.notifications.unreadCount.invalidate();
    },
  });
  const markAllRead = trpc.notifications.markAllRead.useMutation({
    onError: error =>
      toast.error(error.message || "Notification action failed. Try again."),
    onSuccess: () => {
      utils.notifications.list.invalidate();
      utils.notifications.unreadCount.invalidate();
    },
  });
  const deleteNotif = trpc.notifications.delete.useMutation({
    onError: error =>
      toast.error(error.message || "Notification action failed. Try again."),
    onSuccess: () => {
      utils.notifications.list.invalidate();
      utils.notifications.unreadCount.invalidate();
    },
  });

  // Group notifications by date
  const grouped = notifs.reduce<Record<DateGroup, typeof notifs>>(
    (acc, n) => {
      const group = getDateGroup(n.createdAt);
      acc[group].push(n);
      return acc;
    },
    { Today: [], Yesterday: [], "This Week": [], Older: [] }
  );

  return {
    notifs,
    isLoading,
    error,
    refetch,
    unread,
    markRead,
    markAllRead,
    deleteNotif,
    grouped,
  };
}

// ── AdminBroadcast state + mutations ──────────────────────────────────────────
export function useAdminBroadcast() {
  const { user } = useAuth();
  const [form, setForm] = useState<{
    userId: string;
    type: NotificationType;
    title: string;
    body: string;
    link: string;
  }>({
    userId: "",
    type: "info",
    title: "",
    body: "",
    link: "",
  });
  const [broadcastForm, setBroadcastForm] = useState<{
    type: NotificationType;
    title: string;
    body: string;
  }>({
    type: "info",
    title: "",
    body: "",
  });

  const sendToUser = trpc.notifications.sendToUser.useMutation({
    onSuccess: () => {
      toast.success("Notification sent to user.");
      setForm({ userId: "", type: "info", title: "", body: "", link: "" });
    },
    onError: e => toast.error(e.message),
  });

  const broadcast = trpc.notifications.broadcastToTenant.useMutation({
    onSuccess: data => {
      toast.success(`Broadcast sent to ${data.sent} user(s).`);
      setBroadcastForm({ type: "info", title: "", body: "" });
    },
    onError: e => toast.error(e.message),
  });

  const tenantId = user?.tenantId;

  return {
    form,
    setForm,
    broadcastForm,
    setBroadcastForm,
    sendToUser,
    broadcast,
    tenantId,
  };
}
