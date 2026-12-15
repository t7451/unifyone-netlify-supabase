import { DashboardPageShell } from "@/components/DashboardPageShell";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  AnnouncementBanner,
  AdminAnnouncementComposer,
} from "@/components/AnnouncementBanner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Bell, Megaphone, Users, Trash2, CheckCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  DATE_GROUP_ORDER,
  NOTIFICATION_TYPE_OPTIONS,
  TYPE_ICONS,
} from "./Notifications.constants";
import { timeAgo } from "./Notifications.utils";
import type {
  NotificationDisplayType,
  NotificationType,
} from "./Notifications.types";
import { useAdminBroadcast, useNotificationList } from "./useNotifications";

// ── NotificationList (Tier 1 full view) ──────────────────────────────────────
function NotificationList() {
  const {
    isLoading,
    error,
    refetch,
    unread,
    markRead,
    markAllRead,
    deleteNotif,
    grouped,
    notifs,
  } = useNotificationList();

  return (
    <div className="space-y-4">
      {/* Header with prominent Mark All Read button */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-primary" />
          <h3 className="font-semibold text-foreground">Your Notifications</h3>
          {(unread?.count ?? 0) > 0 && (
            <Badge className="border-primary/30 bg-primary/20 text-xs text-primary">
              {unread?.count} unread
            </Badge>
          )}
        </div>
        <Button
          size="sm"
          className="min-h-11 bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:bg-primary/40 disabled:text-primary-foreground/70"
          onClick={() => markAllRead.mutate()}
          disabled={
            !!error || markAllRead.isPending || (unread?.count ?? 0) === 0
          }
        >
          <CheckCheck className="mr-1.5 h-3.5 w-3.5" />
          {markAllRead.isPending ? "Marking…" : "Mark all as read"}
        </Button>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-card p-5 space-y-3"
        >
          <p className="font-medium">Could not load notifications</p>
          <p className="text-sm text-muted-foreground">{error.message}</p>
          <Button variant="outline" onClick={() => void refetch()}>
            Retry notifications
          </Button>
        </div>
      ) : isLoading ? (
        <div className="space-y-5">
          {["Today", "Yesterday", "This Week"].map(group => (
            <div key={group} className="space-y-3">
              <div className="flex items-center gap-3">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-px flex-1" />
              </div>
              {Array.from({ length: 2 }).map((_, index) => (
                <div
                  key={`${group}-${index}`}
                  className="flex gap-3 rounded-xl border border-border bg-muted/40 p-4"
                >
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-4/5" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : notifs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/40 px-6 py-16 text-center">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 ring-1 ring-primary/20">
            <Bell className="h-7 w-7 text-primary" />
          </div>
          <p className="text-lg font-semibold text-foreground">
            All caught up!
          </p>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            You&apos;ll see order updates, payment alerts, and team activity
            here.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {DATE_GROUP_ORDER.map(group => {
            const items = grouped[group];
            if (items.length === 0) return null;
            return (
              <div key={group} className="space-y-1">
                {/* Date separator header */}
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {group}
                  </span>
                  <div className="flex-1 h-px bg-muted/40" />
                </div>

                {items.map(n => {
                  const notificationType: NotificationDisplayType =
                    NOTIFICATION_TYPE_OPTIONS.includes(
                      n.type as NotificationType
                    )
                      ? (n.type as NotificationDisplayType)
                      : "system";
                  const typeInfo = TYPE_ICONS[notificationType];
                  const Icon = typeInfo.icon;
                  return (
                    <div
                      key={n.id}
                      className={cn(
                        "group flex gap-3 rounded-xl border p-4 transition-colors",
                        n.read
                          ? "border-border/70 bg-white/[0.03] hover:bg-white/[0.05]"
                          : "border-primary/20 bg-primary/[0.06] hover:bg-primary/[0.1]"
                      )}
                    >
                      <div
                        className={cn(
                          "mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full",
                          typeInfo.background
                        )}
                      >
                        <Icon className={cn("h-4 w-4", typeInfo.color)} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-2">
                          <p
                            className={cn(
                              "text-sm leading-tight",
                              n.read
                                ? "text-muted-foreground"
                                : "text-foreground font-medium"
                            )}
                          >
                            {n.title}
                          </p>
                          {!n.read && (
                            <span className="flex-shrink-0 h-2 w-2 rounded-full bg-primary mt-1.5" />
                          )}
                        </div>
                        {n.body && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {n.body}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-600 mt-1">
                          {timeAgo(n.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                        {!n.read && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11 text-muted-foreground hover:text-primary"
                            onClick={() => markRead.mutate({ id: n.id })}
                            disabled={markRead.isPending}
                            title="Mark as read"
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-11 w-11 text-muted-foreground hover:text-red-400"
                          onClick={() => deleteNotif.mutate({ id: n.id })}
                          disabled={deleteNotif.isPending}
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── AdminBroadcast (Tier 2) ───────────────────────────────────────────────────
function AdminBroadcast() {
  const {
    form,
    setForm,
    broadcastForm,
    setBroadcastForm,
    sendToUser,
    broadcast,
    tenantId,
  } = useAdminBroadcast();

  return (
    <div className="space-y-6">
      {/* Send to specific user */}
      <Card className="border-border bg-muted/40">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-400" />
            <CardTitle className="text-base">Send to Specific User</CardTitle>
          </div>
          <CardDescription>
            Push a targeted notification to a specific user by their ID.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>User ID</Label>
              <Input
                placeholder="e.g. 42"
                type="number"
                value={form.userId}
                onChange={e => setForm(f => ({ ...f, userId: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select
                value={form.type}
                onValueChange={value =>
                  setForm(current => ({
                    ...current,
                    type: value as NotificationType,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {NOTIFICATION_TYPE_OPTIONS.map(type => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Title</Label>
              <Input
                placeholder="Notification title"
                value={form.title}
                onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Body (optional)</Label>
              <Input
                placeholder="Additional details"
                value={form.body}
                onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
              />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Link (optional)</Label>
              <Input
                placeholder="/dashboard or https://..."
                value={form.link}
                onChange={e => setForm(f => ({ ...f, link: e.target.value }))}
              />
            </div>
          </div>
          <Button
            onClick={() => {
              if (!form.userId || !form.title) {
                toast.error("User ID and title are required.");
                return;
              }
              sendToUser.mutate({
                userId: parseInt(form.userId, 10),
                type: form.type,
                title: form.title,
                body: form.body || undefined,
                link: form.link || undefined,
              });
            }}
            disabled={sendToUser.isPending}
            className="bg-indigo-500 hover:bg-indigo-600 text-foreground"
          >
            <Bell className="h-4 w-4 mr-2" />
            {sendToUser.isPending ? "Sending…" : "Send Notification"}
          </Button>
        </CardContent>
      </Card>

      {/* Broadcast to all tenant users */}
      <Card className="border-border bg-muted/40">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">
              Broadcast to All Tenant Users
            </CardTitle>
          </div>
          <CardDescription>
            Send a notification to every user in your current tenant workspace.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select
                value={broadcastForm.type}
                onValueChange={value =>
                  setBroadcastForm(current => ({
                    ...current,
                    type: value as NotificationType,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {NOTIFICATION_TYPE_OPTIONS.map(type => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Title</Label>
              <Input
                placeholder="e.g. New feature available!"
                value={broadcastForm.title}
                onChange={e =>
                  setBroadcastForm(f => ({ ...f, title: e.target.value }))
                }
              />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Body (optional)</Label>
              <Input
                placeholder="Brief description"
                value={broadcastForm.body}
                onChange={e =>
                  setBroadcastForm(f => ({ ...f, body: e.target.value }))
                }
              />
            </div>
          </div>
          <Button
            onClick={() => {
              if (!tenantId) {
                toast.error("No active tenant.");
                return;
              }
              if (!broadcastForm.title) {
                toast.error("Title is required.");
                return;
              }
              broadcast.mutate({
                tenantId,
                type: broadcastForm.type,
                title: broadcastForm.title,
                body: broadcastForm.body || undefined,
              });
            }}
            disabled={broadcast.isPending}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
          >
            <Megaphone className="h-4 w-4 mr-2" />
            {broadcast.isPending ? "Broadcasting…" : "Broadcast to All Users"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Main Notifications Page ───────────────────────────────────────────────────
export default function Notifications() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  return (
    <DashboardPageShell
      eyebrow="Your account"
      title="Notification Center"
      description="Manage your in-app alerts, admin broadcasts, and announcements."
    >
      {/* Active announcement banners */}
      <AnnouncementBanner />

      {/* Tabs */}
      <Tabs defaultValue="inbox">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 border border-border bg-muted p-1">
          <TabsTrigger
            value="inbox"
            className="min-h-11 data-[state=active]:bg-background data-[state=active]:text-foreground"
          >
            <Bell className="h-3.5 w-3.5 mr-1.5" />
            Inbox
          </TabsTrigger>
          {isAdmin && (
            <>
              <TabsTrigger
                value="broadcast"
                className="min-h-11 data-[state=active]:bg-background data-[state=active]:text-foreground"
              >
                <Megaphone className="h-3.5 w-3.5 mr-1.5" />
                Broadcast
              </TabsTrigger>
              <TabsTrigger
                value="announcements"
                className="min-h-11 data-[state=active]:bg-background data-[state=active]:text-foreground"
              >
                <Megaphone className="h-3.5 w-3.5 mr-1.5" />
                Announcements
              </TabsTrigger>
            </>
          )}
        </TabsList>

        <TabsContent value="inbox" className="mt-4">
          <NotificationList />
        </TabsContent>

        {isAdmin && (
          <>
            <TabsContent value="broadcast" className="mt-4">
              <AdminBroadcast />
            </TabsContent>
            <TabsContent value="announcements" className="mt-4">
              <AdminAnnouncementComposer />
            </TabsContent>
          </>
        )}
      </Tabs>
    </DashboardPageShell>
  );
}
