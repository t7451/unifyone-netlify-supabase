import { Link } from "wouter";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Copy,
  Crown,
  Database,
  Download,
  ExternalLink,
  FileJson,
  Flag,
  Gift,
  KeyRound,
  Loader2,
  Lock,
  MessageSquare,
  RefreshCw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Store,
  UserRoundCog,
  WalletCards,
} from "lucide-react";

import {
  PROVISIONING_TEMPLATES,
  TEMPLATE_KEY_BY_NAME,
} from "./MasterControl.constants";
import type {
  SubscriptionStatus,
  TenantForm,
  TenantStatus,
} from "./MasterControl.types";
import {
  formatCurrency,
  getBoolean,
  getDateLabel,
  getNumber,
  getString,
  healthForTenant,
} from "./MasterControl.utils";
import { useMasterControl } from "./useMasterControl";

export default function MasterControl() {
  const {
    status,
    snapshot,
    snapshotRecord,
    claimOwnerAccess,
    updateTenantControls,
    createFromTemplate,
    cloneTenant,
    transferOwnership,
    quickAction,
    grantCredits,
    updateFeatureFlags,
    askKai,
    tenants,
    plans,
    modules,
    selectedTenantId,
    setSelectedTenantId,
    tenantSearch,
    setTenantSearch,
    selectedTemplate,
    setSelectedTemplate,
    provisionName,
    setProvisionName,
    transferEmail,
    setTransferEmail,
    creditGrant,
    setCreditGrant,
    creditGrantExpires,
    setCreditGrantExpires,
    kaiCommand,
    setKaiCommand,
    chatMessages,
    selectedTenant,
    form,
    planById,
    filteredTenants,
    featureRows,
    metrics,
    account,
    canUse,
    needsClaim,
    updateField,
    saveTenant,
    exportTenantJson,
    exportTenantsCsv,
    runKaiCommand,
  } = useMasterControl();
  const auditEntries = snapshot.data?.observability?.auditLogSummary ?? [];
  const pastDue = snapshot.data?.billing?.failedPaymentQueue ?? [];
  const annualRunRate = snapshot.data?.billing?.revenueForecast?.annualRunRate;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <Badge className="bg-amber-500/15 text-amber-400 border border-amber-500/25">
              Owner Only
            </Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Crown className="h-6 w-6 text-amber-400" /> Master Control Plane
          </h1>
          <p className="text-sm text-muted-foreground mt-2 max-w-3xl leading-6">
            Central command for tenant lifecycle, feature flags, AI governance,
            security, monetization, and Kai-assisted platform operations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              void status.refetch();
              if (canUse) void snapshot.refetch();
            }}
            disabled={status.isFetching || snapshot.isFetching}
          >
            <RefreshCw className="h-4 w-4" /> Refresh owner controls
          </Button>
          <Button asChild>
            <Link href="/developer">
              Developer Hub <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-6">
        <Card className="border-amber-500/20 bg-amber-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-amber-400" /> Owner Access
            </CardTitle>
            <CardDescription>
              Master Control is keyed to your exact account id, not a public
              username.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {status.isLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Checking account
              </div>
            ) : status.isError ? (
              <div role="alert" className="space-y-2 text-sm">
                <p>Owner access could not be verified.</p>
                <Button variant="outline" onClick={() => void status.refetch()}>
                  Retry owner access
                </Button>
              </div>
            ) : (
              <>
                <div className="grid gap-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Signed in as
                    </p>
                    <p className="font-medium">
                      {account?.username ?? account?.email ?? account?.openId}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Account id</p>
                    <p className="font-mono text-xs break-all">
                      {account?.openId}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant={canUse ? "default" : "destructive"}>
                      {canUse ? "Master account matched" : "Not master account"}
                    </Badge>
                    <Badge variant="outline">
                      Role: {account?.role ?? "unknown"}
                    </Badge>
                    <Badge variant="outline">
                      Username: {account?.username ?? "not set"}
                    </Badge>
                  </div>
                </div>

                {canUse && needsClaim && (
                  <Button
                    className="w-full"
                    onClick={() => claimOwnerAccess.mutate()}
                    disabled={claimOwnerAccess.isPending}
                  >
                    {claimOwnerAccess.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Crown className="h-4 w-4" />
                    )}
                    Claim Master Access
                  </Button>
                )}

                {!canUse && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive flex gap-2">
                    <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                    This dashboard is locked unless the signed-in account id
                    matches the platform owner account.
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4" /> Control Modules
            </CardTitle>
            <CardDescription>
              Jump straight into no-code areas that change the platform.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {canUse &&
                snapshot.isSuccess &&
                modules.map(module => (
                  <Button
                    key={module.path}
                    asChild
                    variant="outline"
                    className="justify-between"
                  >
                    <Link href={module.path}>
                      {module.label} <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                ))}
              {(!canUse || !snapshot.isSuccess || !modules.length) && (
                <p className="text-sm text-muted-foreground">
                  {status.isError
                    ? "Modules appear after owner access is verified."
                    : !canUse
                      ? "Modules are available to the platform owner."
                      : snapshot.isError
                        ? "Modules could not be loaded."
                        : snapshot.isLoading
                          ? "Loading modules…"
                          : "No control modules reported."}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {canUse && snapshot.isError && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 p-4"
        >
          <p className="mb-3">The owner dashboard data could not be loaded.</p>
          <Button variant="outline" onClick={() => void snapshot.refetch()}>
            Retry owner dashboard
          </Button>
        </div>
      )}

      {canUse && snapshot.isLoading && (
        <p role="status" className="text-sm text-muted-foreground">
          Loading owner dashboard…
        </p>
      )}

      {canUse && snapshot.isSuccess && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
            <MetricCard
              label="Active tenants"
              value={metrics.activeTenants ?? "—"}
              helper={`${tenants.length} total`}
            />
            <MetricCard
              label="Plan-based MRR"
              value={metrics.mrr == null ? "—" : formatCurrency(metrics.mrr)}
              helper="Estimate from the billing snapshot"
            />
            <MetricCard
              label="Recorded Kai requests"
              value={metrics.kaiQueries ?? "—"}
              helper="Usage in the snapshot"
            />
            <MetricCard
              label="Failed webhooks"
              value={metrics.failedWebhooks ?? "—"}
              helper="Last 30 days"
            />
            <MetricCard
              label="Active users"
              value={metrics.activeUsers ?? "—"}
              helper="Signed in during the last 30 days"
            />
          </div>

          <Tabs defaultValue="tenants" className="space-y-4">
            <TabsList className="flex h-auto w-full flex-wrap justify-start">
              <TabsTrigger value="tenants">Tenants</TabsTrigger>
              <TabsTrigger value="modules">Modules</TabsTrigger>
              <TabsTrigger value="ai">AI Governance</TabsTrigger>
              <TabsTrigger value="observability">Observability</TabsTrigger>
              <TabsTrigger value="monetization">Monetization</TabsTrigger>
              <TabsTrigger value="kai">Kai Command</TabsTrigger>
            </TabsList>

            <TabsContent value="tenants" className="space-y-6">
              <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_0.8fr] gap-6">
                <Card>
                  <CardHeader>
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Database className="h-4 w-4" /> Tenant Directory
                        </CardTitle>
                        <CardDescription>
                          Search, inspect health, and trigger common lifecycle
                          operations.
                        </CardDescription>
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Input
                          value={tenantSearch}
                          onChange={event =>
                            setTenantSearch(event.target.value)
                          }
                          placeholder="Search tenant, owner, email, plan..."
                          className="sm:w-72"
                        />
                        <Button variant="outline" onClick={exportTenantsCsv}>
                          <Download className="h-4 w-4" /> CSV
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Tenant ID</TableHead>
                          <TableHead>Owner</TableHead>
                          <TableHead>Plan / MRR</TableHead>
                          <TableHead>Users</TableHead>
                          <TableHead>Last activity</TableHead>
                          <TableHead>Shopify</TableHead>
                          <TableHead>Kai / Gigs</TableHead>
                          <TableHead>Risk score</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredTenants.map(tenant => {
                          const plan = planById.get(String(tenant.planId));
                          const health = healthForTenant(tenant);
                          const mrr = getNumber(
                            tenant,
                            ["mrr", "monthlyRecurringRevenue"],
                            getNumber(plan, ["priceMonthly"], 0)
                          );
                          const activeUsers = getNumber(
                            tenant,
                            ["activeUsers", "activeUserCount", "usersActive"],
                            0
                          );
                          const kaiCredits = getNumber(
                            tenant,
                            ["kaiCreditsUsed", "creditsUsed", "aiCreditsUsed"],
                            0
                          );
                          const gigConnections = getNumber(
                            tenant,
                            [
                              "gigConnections",
                              "gigConnectionCount",
                              "connectedGigs",
                            ],
                            0
                          );
                          return (
                            <TableRow
                              key={tenant.id}
                              data-state={
                                String(tenant.id) === selectedTenantId
                                  ? "selected"
                                  : undefined
                              }
                            >
                              <TableCell>
                                <button
                                  className="text-left"
                                  onClick={() =>
                                    setSelectedTenantId(String(tenant.id))
                                  }
                                >
                                  <span className="font-medium">
                                    {tenant.name}
                                  </span>
                                  <span className="block text-xs text-muted-foreground">
                                    #{tenant.id} · {tenant.slug}
                                  </span>
                                </button>
                              </TableCell>
                              <TableCell>
                                <span className="font-medium">
                                  {getString(
                                    tenant,
                                    ["ownerName", "owner", "ownerOpenId"],
                                    "Unassigned"
                                  )}
                                </span>
                                <span className="block max-w-48 truncate text-xs text-muted-foreground">
                                  {getString(
                                    tenant,
                                    [
                                      "ownerEmail",
                                      "email",
                                      "ownerOpenId",
                                      "openId",
                                    ],
                                    "No owner email"
                                  )}
                                </span>
                              </TableCell>
                              <TableCell>
                                <span>
                                  {getString(plan, ["name", "slug"], "No plan")}
                                </span>
                                <span className="block text-xs text-muted-foreground">
                                  {formatCurrency(mrr)} MRR
                                </span>
                              </TableCell>
                              <TableCell>{activeUsers || "—"}</TableCell>
                              <TableCell>
                                {getDateLabel(tenant, [
                                  "lastActivityAt",
                                  "lastSeenAt",
                                  "updatedAt",
                                ])}
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant={
                                    getBoolean(tenant, ["shopifySyncEnabled"])
                                      ? "default"
                                      : "outline"
                                  }
                                >
                                  {getString(
                                    tenant,
                                    ["shopifySyncStatus"],
                                    getBoolean(tenant, ["shopifySyncEnabled"])
                                      ? "sync on"
                                      : "off"
                                  )}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <span>{kaiCredits} credits</span>
                                <span className="block text-xs text-muted-foreground">
                                  {gigConnections} gig links
                                </span>
                              </TableCell>
                              <TableCell>
                                <div className="min-w-28 space-y-1">
                                  <div className="flex items-center justify-between text-xs">
                                    <span>{health.label}</span>
                                    {health.score != null && (
                                      <span>{health.score}%</span>
                                    )}
                                  </div>
                                  {health.score != null && (
                                    <div className="h-2 rounded-full bg-muted">
                                      <div
                                        className={`h-2 rounded-full ${health.className}`}
                                        style={{ width: `${health.score}%` }}
                                      />
                                    </div>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-wrap gap-1">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={quickAction.isPending}
                                    onClick={() =>
                                      quickAction.mutate({
                                        action:
                                          tenant.status === "suspended"
                                            ? "reactivate"
                                            : "suspend",
                                        tenantId: tenant.id,
                                      })
                                    }
                                  >
                                    {tenant.status === "suspended"
                                      ? "Reactivate"
                                      : "Suspend"}
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={quickAction.isPending}
                                    onClick={() => {
                                      const reason = window.prompt(
                                        "Reason for impersonation intent (min 5 chars, audited):"
                                      );
                                      if (!reason || reason.trim().length < 5) {
                                        toast.error(
                                          "A reason of at least 5 characters is required"
                                        );
                                        return;
                                      }
                                      quickAction.mutate({
                                        action: "impersonationIntent",
                                        tenantId: tenant.id,
                                        reason: reason.trim(),
                                      });
                                    }}
                                  >
                                    <UserRoundCog className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                    {!filteredTenants.length && (
                      <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                        No tenants match this search.
                      </div>
                    )}
                  </CardContent>
                </Card>

                <div className="space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4" /> Provisioning Wizard
                      </CardTitle>
                      <CardDescription>
                        Template-driven tenant creation plan. Backend execution
                        can attach later.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <Select
                        value={selectedTemplate}
                        onValueChange={setSelectedTemplate}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PROVISIONING_TEMPLATES.map(template => (
                            <SelectItem
                              key={template.name}
                              value={template.name}
                            >
                              {template.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {PROVISIONING_TEMPLATES.filter(
                        template => template.name === selectedTemplate
                      ).map(template => (
                        <div
                          key={template.name}
                          className="rounded-lg border p-3 text-sm"
                        >
                          <p className="font-medium">{template.name}</p>
                          <p className="text-muted-foreground">
                            {template.description}
                          </p>
                          <Badge className="mt-3" variant="outline">
                            Recommended plan: {template.plan}
                          </Badge>
                        </div>
                      ))}
                      <div className="space-y-2">
                        <Label>New tenant name</Label>
                        <Input
                          value={provisionName}
                          onChange={event =>
                            setProvisionName(event.target.value)
                          }
                          placeholder="Acme Co"
                        />
                      </div>
                      <Button
                        className="w-full"
                        disabled={
                          createFromTemplate.isPending ||
                          provisionName.trim().length < 2
                        }
                        onClick={() => {
                          const templateKey =
                            TEMPLATE_KEY_BY_NAME[selectedTemplate];
                          if (!templateKey) {
                            toast.error(
                              `Unknown template: ${selectedTemplate}`
                            );
                            return;
                          }
                          createFromTemplate.mutate({
                            template: templateKey,
                            name: provisionName.trim(),
                          });
                        }}
                      >
                        {createFromTemplate.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Sparkles className="h-4 w-4" />
                        )}
                        Provision Tenant
                      </Button>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Transfer Ownership</CardTitle>
                      <CardDescription>
                        Prepare owner transfer with audit and cooldown controls.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <Label>New owner email or OpenID</Label>
                      <Input
                        value={transferEmail}
                        onChange={event => setTransferEmail(event.target.value)}
                        placeholder="owner@example.com or oauth|..."
                      />
                      <Button
                        variant="outline"
                        className="w-full"
                        disabled={
                          !selectedTenant ||
                          transferEmail.trim().length === 0 ||
                          transferOwnership.isPending
                        }
                        onClick={() => {
                          if (!selectedTenant) {
                            toast.error("Select a tenant first");
                            return;
                          }
                          const target = transferEmail.trim();
                          transferOwnership.mutate({
                            tenantId: selectedTenant.id,
                            ...(target.includes("@")
                              ? { targetEmail: target }
                              : { targetOpenId: target }),
                          });
                        }}
                      >
                        {transferOwnership.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <KeyRound className="h-4 w-4" />
                        )}{" "}
                        Stage Transfer
                      </Button>
                    </CardContent>
                  </Card>

                  <TenantEditCard
                    form={form}
                    plans={plans}
                    selectedTenant={selectedTenant}
                    isPending={updateTenantControls.isPending}
                    isCloning={cloneTenant.isPending}
                    onSave={saveTenant}
                    onFieldChange={updateField}
                    onExportJson={exportTenantJson}
                    onClone={() => {
                      if (!selectedTenant) return;
                      cloneTenant.mutate({ sourceTenantId: selectedTenant.id });
                    }}
                  />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="modules" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Flag className="h-4 w-4" /> Platform Modules & Feature
                    Flags
                  </CardTitle>
                  <CardDescription>
                    Matrix view for global defaults, tenant overrides, rollout
                    percentage, and soft/hard enforcement.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Module</TableHead>
                        <TableHead>Global Default</TableHead>
                        <TableHead>Tenant Override</TableHead>
                        <TableHead>Rollout %</TableHead>
                        <TableHead>Soft / Hard Flag</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {featureRows.map(row => (
                        <TableRow key={row.name}>
                          <TableCell className="font-medium">
                            {row.name}
                          </TableCell>
                          <TableCell>
                            <Switch
                              checked={row.globalDefault}
                              disabled={updateFeatureFlags.isPending}
                              aria-label={`${row.name} default`}
                              onCheckedChange={checked =>
                                updateFeatureFlags.mutate({
                                  scope: "global",
                                  flags: [
                                    {
                                      key: row.key,
                                      enabled: checked,
                                      rolloutPercent: row.rolloutPercent,
                                      flagType: row.flagMode,
                                    },
                                  ],
                                })
                              }
                            />
                          </TableCell>
                          <TableCell>
                            <Select
                              value={row.tenantOverride}
                              disabled={updateFeatureFlags.isPending}
                              onValueChange={value => {
                                if (value !== "enabled" && value !== "disabled")
                                  return;
                                if (!selectedTenant) {
                                  toast.error(
                                    "Select a tenant before overriding a flag"
                                  );
                                  return;
                                }
                                updateFeatureFlags.mutate({
                                  scope: "tenant",
                                  tenantId: selectedTenant.id,
                                  flags: [
                                    {
                                      key: row.key,
                                      enabled: value === "enabled",
                                      rolloutPercent: row.rolloutPercent,
                                      flagType: row.flagMode,
                                    },
                                  ],
                                });
                              }}
                            >
                              <SelectTrigger className="w-40">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="inherit">inherit</SelectItem>
                                <SelectItem value="enabled">enabled</SelectItem>
                                <SelectItem value="disabled">
                                  disabled
                                </SelectItem>
                                <SelectItem value="select tenant">
                                  select tenant
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <div className="min-w-44 space-y-1">
                              <Progress value={row.rolloutPercent} />
                              <p className="text-xs text-muted-foreground">
                                {row.rolloutPercent}% rollout
                              </p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                row.flagMode === "hard"
                                  ? "destructive"
                                  : "outline"
                              }
                            >
                              {row.flagMode}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="ai" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Bot className="h-4 w-4" /> Global AI Router Rules
                    </CardTitle>
                    <CardDescription>
                      Model routing, tenant isolation, and safety defaults.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <ControlLine
                      label="Default route"
                      value={getString(
                        snapshotRecord,
                        ["aiDefaultRoute", "defaultAiRoute"],
                        "Claude primary · fallback local rules"
                      )}
                    />
                    <ControlLine
                      label="PII boundary"
                      value="Mask customer PII before prompt logging"
                    />
                    <ControlLine
                      label="High-risk actions"
                      value="Require owner approval for refunds, suspensions, or data export"
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Tenant Credit Pools</CardTitle>
                    <CardDescription>
                      Burst limits and temporary grant controls.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-lg border p-3">
                        <p className="text-xs text-muted-foreground">Pool</p>
                        <p className="text-2xl font-bold">
                          {getNumber(
                            selectedTenant,
                            ["creditPool", "kaiCreditPool"],
                            2500
                          )}
                        </p>
                      </div>
                      <div className="rounded-lg border p-3">
                        <p className="text-xs text-muted-foreground">
                          Burst limit
                        </p>
                        <p className="text-2xl font-bold">
                          {getNumber(
                            selectedTenant,
                            ["burstLimit", "kaiBurstLimit"],
                            400
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>Temporary credits</Label>
                        <Input
                          value={creditGrant}
                          onChange={event => setCreditGrant(event.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Expiration</Label>
                        <Input
                          value={creditGrantExpires}
                          onChange={event =>
                            setCreditGrantExpires(event.target.value)
                          }
                        />
                      </div>
                    </div>
                    <Button
                      disabled={!selectedTenant || grantCredits.isPending}
                      onClick={() => {
                        if (!selectedTenant) {
                          toast.error("Select a tenant first");
                          return;
                        }
                        const amount = Number.parseInt(creditGrant, 10);
                        if (!Number.isFinite(amount) || amount <= 0) {
                          toast.error("Enter a positive credit amount");
                          return;
                        }
                        const parsedDays = Number.parseInt(
                          creditGrantExpires,
                          10
                        );
                        const days = Number.isNaN(parsedDays) ? 7 : parsedDays;
                        if (days <= 0) {
                          toast.error("Expiration must be at least 1 day");
                          return;
                        }
                        grantCredits.mutate({
                          tenantId: selectedTenant.id,
                          amount,
                          expiresAt: new Date(
                            Date.now() + days * 24 * 60 * 60 * 1000
                          ),
                          reason: `Owner console grant: ${amount} credits for ${days} days`,
                        });
                      }}
                    >
                      {grantCredits.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Gift className="h-4 w-4" />
                      )}{" "}
                      Grant Credits
                    </Button>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Kai Prompt Override Library</CardTitle>
                    <CardDescription>
                      Tenant-specific prompt packs and governed overrides.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {[
                      "Gig worker onboarding coach",
                      "Tax-safe expense categorizer",
                      "Commerce conversion analyst",
                    ].map(prompt => (
                      <div
                        key={prompt}
                        className="flex items-center justify-between rounded-lg border p-3 text-sm"
                      >
                        <span>{prompt}</span>
                        <Badge variant="outline">library</Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Usage Analytics</CardTitle>
                    <CardDescription>
                      Kai usage, cost controls, and anomaly watch.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <ControlLine
                      label="Recorded requests"
                      value={String(metrics.kaiQueries ?? "—")}
                    />
                    <ControlLine
                      label="Credits used"
                      value={String(
                        getNumber(
                          selectedTenant,
                          ["kaiCreditsUsed", "creditsUsed"],
                          0
                        )
                      )}
                    />
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="observability" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Logs & Audit</CardTitle>
                    <CardDescription>
                      Owner actions, tenant changes, and impersonation intents.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {auditEntries.length ? (
                      <ul className="space-y-2">
                        {auditEntries.slice(0, 10).map(entry => (
                          <li
                            key={entry.id}
                            className="rounded-lg border p-3 break-words"
                          >
                            <p className="font-medium">{entry.action}</p>
                            <p className="text-xs text-muted-foreground">
                              {entry.entityType} ·{" "}
                              {new Date(entry.createdAt).toLocaleString()}
                            </p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-muted-foreground">
                        No audit entries in this snapshot.
                      </p>
                    )}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Security Controls</CardTitle>
                    <CardDescription>
                      Owner access and audit requirements.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <ControlLine
                      label="Impersonation"
                      value={
                        snapshot.data?.securityControls?.impersonationMode ===
                        "intent-only"
                          ? "Intent required"
                          : "Unavailable"
                      }
                    />
                    <ControlLine
                      label="Audit records"
                      value={
                        snapshot.data?.securityControls?.auditRequired
                          ? "Required"
                          : "Unavailable"
                      }
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Compliance</CardTitle>
                    <CardDescription>
                      Exports and tenant-specific retention overrides.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={exportTenantJson}
                      disabled={!selectedTenant}
                    >
                      <FileJson className="h-4 w-4" /> Compliance JSON Export
                    </Button>
                    <ControlLine
                      label="Tenant override"
                      value={getString(
                        selectedTenant,
                        ["dataRetentionOverride"],
                        "inherit"
                      )}
                    />
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="monetization" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <WalletCards className="h-4 w-4" /> Billing Oversight
                    </CardTitle>
                    <CardDescription>
                      Subscription state and failed payment queue.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <ControlLine
                      label="Selected tenant subscription"
                      value={form?.subscriptionStatus ?? "none"}
                    />
                    <ControlLine
                      label="Past-due workspaces"
                      value={String(pastDue.length)}
                    />
                    {pastDue.length > 0 && (
                      <details className="rounded-lg border p-3 text-sm">
                        <summary className="cursor-pointer font-medium">
                          View past-due workspaces
                        </summary>
                        <ul className="mt-2 space-y-2">
                          {pastDue.map(tenant => (
                            <li key={tenant.tenantId}>
                              {tenant.name} · {tenant.planName ?? "No plan"}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Credits, Discounts & Upgrades</CardTitle>
                    <CardDescription>
                      Open billing and discount management.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-2">
                    <Button asChild variant="outline">
                      <Link href="/billing">
                        <Gift className="h-4 w-4" /> Open Billing
                      </Link>
                    </Button>
                    <Button asChild variant="outline">
                      <Link href="/discounts">
                        <Copy className="h-4 w-4" /> Manage Discounts
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Plan-Based Revenue</CardTitle>
                    <CardDescription>
                      Estimated recurring revenue from the subscription
                      snapshot.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <ControlLine
                      label="Current MRR"
                      value={
                        metrics.mrr == null ? "—" : formatCurrency(metrics.mrr)
                      }
                    />
                    <ControlLine
                      label="Annual run rate"
                      value={
                        annualRunRate == null
                          ? "—"
                          : formatCurrency(annualRunRate)
                      }
                    />
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="kai" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4" /> Kai Command Panel
                  </CardTitle>
                  <CardDescription>
                    Read-only Q&amp;A with Kai (the ask_kai assistant), scoped
                    to the selected tenant. This panel answers questions only —
                    it does not execute platform commands.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {[
                      "Summarize tenant risk",
                      "Draft rollout plan",
                      "Prepare credit grant",
                      "Explain failed payments",
                    ].map(prompt => (
                      <Button
                        key={prompt}
                        variant="outline"
                        size="sm"
                        disabled={askKai.isPending}
                        onClick={() => runKaiCommand(prompt)}
                      >
                        {prompt}
                      </Button>
                    ))}
                  </div>
                  <div className="max-h-80 space-y-3 overflow-y-auto rounded-lg border p-3">
                    {chatMessages.map((message, index) => (
                      <div
                        key={`${message.role}-${index}`}
                        className="rounded-lg bg-muted/50 p-3 text-sm"
                      >
                        <p className="mb-1 font-medium">{message.role}</p>
                        <p className="text-muted-foreground">
                          {message.content}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Textarea
                      value={kaiCommand}
                      onChange={event => setKaiCommand(event.target.value)}
                      placeholder="Ask Kai to inspect a tenant, draft an action, or summarize platform risk..."
                    />
                    <Button
                      className="sm:self-end"
                      disabled={
                        askKai.isPending || kaiCommand.trim().length === 0
                      }
                      onClick={() => runKaiCommand()}
                    >
                      {askKai.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Bot className="h-4 w-4" />
                      )}{" "}
                      {askKai.isPending ? "Asking…" : "Send"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Master
                Operating Notes
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm text-muted-foreground">
              <div className="rounded-lg border border-border p-3">
                Account access is granted by exact account id, so a copied
                username cannot unlock this page.
              </div>
              <div className="rounded-lg border border-border p-3">
                Secrets still belong in environment variables or provider
                vaults; this page avoids displaying token values.
              </div>
              <div className="rounded-lg border border-border p-3">
                Destructive commands are represented as staged intents until
                backend command endpoints are available.
              </div>
            </CardContent>
          </Card>
        </>
      )}

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <ExternalLink className="h-3.5 w-3.5" /> Master Control account id:{" "}
        {status.data?.expectedOpenId ?? "loading"}
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  helper,
}: {
  label: string;
  value: string | number;
  helper: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-bold">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{helper}</p>
      </CardContent>
    </Card>
  );
}

function ControlLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

function TenantEditCard({
  form,
  plans,
  selectedTenant,
  isPending,
  isCloning,
  onSave,
  onFieldChange,
  onExportJson,
  onClone,
}: {
  form: TenantForm | null;
  plans: Array<{ id: number; name: string; slug: string }>;
  selectedTenant: { id: number; name: string } | undefined;
  isPending: boolean;
  isCloning: boolean;
  onSave: () => void;
  onFieldChange: <K extends keyof TenantForm>(
    key: K,
    value: TenantForm[K]
  ) => void;
  onExportJson: () => void;
  onClone: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Store className="h-4 w-4" /> Tenant Controls
        </CardTitle>
        <CardDescription>
          Suspend/reactivate, export JSON, clone intent, and edit high-level
          settings.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!selectedTenant || !form ? (
          <div className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground text-center">
            Select a tenant to edit platform controls.
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={onExportJson}>
                <FileJson className="h-4 w-4" /> Export JSON
              </Button>
              <Button variant="outline" disabled={isCloning} onClick={onClone}>
                {isCloning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}{" "}
                Clone Tenant
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input
                  value={form.name}
                  onChange={event => onFieldChange("name", event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Domain</Label>
                <Input
                  value={form.domain}
                  onChange={event =>
                    onFieldChange("domain", event.target.value)
                  }
                  placeholder="example.com"
                />
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={form.status}
                  onValueChange={value =>
                    onFieldChange("status", value as TenantStatus)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(
                      ["active", "trial", "suspended", "cancelled"] as const
                    ).map(value => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Subscription</Label>
                <Select
                  value={form.subscriptionStatus}
                  onValueChange={value =>
                    onFieldChange(
                      "subscriptionStatus",
                      value as SubscriptionStatus
                    )
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(
                      [
                        "active",
                        "trialing",
                        "past_due",
                        "cancelled",
                        "none",
                      ] as const
                    ).map(value => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Plan</Label>
                <Select
                  value={form.planId}
                  onValueChange={value => onFieldChange("planId", value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No plan</SelectItem>
                    {plans.map(plan => (
                      <SelectItem key={plan.id} value={String(plan.id)}>
                        {plan.name} ({plan.slug})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Logo URL</Label>
                <Input
                  value={form.logoUrl}
                  onChange={event =>
                    onFieldChange("logoUrl", event.target.value)
                  }
                  placeholder="https://..."
                />
              </div>
              <div className="space-y-2">
                <Label>Shopify Shop Domain</Label>
                <Input
                  value={form.shopifyShopDomain}
                  onChange={event =>
                    onFieldChange("shopifyShopDomain", event.target.value)
                  }
                  placeholder="store.myshopify.com"
                />
              </div>
              <div className="space-y-2">
                <Label>Shopify Checkout URL</Label>
                <Input
                  value={form.shopifyCheckoutUrl}
                  onChange={event =>
                    onFieldChange("shopifyCheckoutUrl", event.target.value)
                  }
                  placeholder="https://..."
                />
              </div>
              <div className="space-y-2">
                <Label>Square Location ID</Label>
                <Input
                  value={form.squareLocationId}
                  onChange={event =>
                    onFieldChange("squareLocationId", event.target.value)
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>n8n Webhook URL</Label>
                <Input
                  value={form.n8nWebhookUrl}
                  onChange={event =>
                    onFieldChange("n8nWebhookUrl", event.target.value)
                  }
                  placeholder="https://..."
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-medium">Shopify Sync</p>
                <p className="text-xs text-muted-foreground">
                  Enable automatic Shopify synchronization for this tenant.
                </p>
              </div>
              <Switch
                checked={form.shopifySyncEnabled}
                onCheckedChange={checked =>
                  onFieldChange("shopifySyncEnabled", checked)
                }
              />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2 text-xs text-muted-foreground">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                Changes apply immediately to the selected tenant.
              </div>
              <Button onClick={onSave} disabled={isPending}>
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Tenant Controls
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
