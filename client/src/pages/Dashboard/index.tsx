import {
  Activity,
  ArrowRight,
  Clock,
  ShieldCheck,
  ShoppingCart,
  TrendingUp,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DashboardPageShell } from "@/components/DashboardPageShell";
import { FeatureOnboardingWizard } from "@/components/FeatureOnboardingWizard";
import { cn } from "@/lib/utils";

import { FeatureCatalogCard } from "./components/FeatureCatalogCard";
import { GettingStartedCard } from "./components/GettingStartedCard";
import { KpiCardsGrid } from "./components/KpiCardsGrid";
import { RecentOrdersCard } from "./components/RecentOrdersCard";
import { RevenueTrendCard } from "./components/RevenueTrendCard";
import { TopProductsCard } from "./components/TopProductsCard";
import {
  formatChange,
  formatCompactCurrency,
  formatRelative,
} from "./Dashboard.utils";
import { useDashboard } from "./useDashboard";

export default function Dashboard() {
  const {
    user,
    navigate,
    chartRange,
    setChartRange,
    onboardingOpen,
    onboardingInitialCategoryId,
    onboardingStatus,
    dashboardOverview,
    revenueByDay,
    topProductsSummary,
    recentOrders,
    openOnboarding,
    handleOnboardingOpenChange,
    handleOnboardingComplete,
    handleOnboardingNavigate,
    kpiCards,
    chartData,
    hasNoOrders,
    visibleRecentOrders,
    visibleTopProducts,
    overview,
    failedQueries,
    refreshing,
    checksPassed,
    refreshDashboard,
    latestOrder,
  } = useDashboard();
  const missingOverview = dashboardOverview.isError ? "Unavailable" : "Loading";
  const status = failedQueries
    ? {
        label: "Needs attention",
        helper: `${failedQueries} of 4 data feeds need retry`,
      }
    : refreshing || !checksPassed
      ? {
          label: "Checking data",
          helper: "Checking KPIs, charts, products and orders",
        }
      : {
          label: "Data loaded",
          helper: "All four dashboard data feeds responded",
        };
  const operationsHealthy = !refreshing && checksPassed && failedQueries === 0;

  return (
    <DashboardPageShell
      eyebrow="Commerce command center"
      title={`Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"}, ${user?.name ?? "operator"}`}
      description="Monitor revenue, fulfillment, customer growth, and product momentum from a single operating view built for daily action."
      actions={
        <>
          <Button
            variant="outline"
            onClick={() => openOnboarding()}
            className="border-border bg-muted/40 text-foreground hover:bg-muted"
          >
            Open feature guide
          </Button>
          <Button
            variant="outline"
            onClick={() => void refreshDashboard()}
            disabled={refreshing}
            aria-busy={refreshing}
            className="border-border bg-muted/40 text-foreground hover:bg-muted"
          >
            {refreshing ? "Refreshing dashboard…" : "Refresh command data"}
          </Button>
          <Button
            onClick={() => navigate("/orders")}
            className="bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Work order queue <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </>
      }
      meta={
        <>
          <Badge
            variant="outline"
            className={cn(
              "border-border bg-muted/40",
              operationsHealthy ? "text-emerald-300" : "text-amber-300"
            )}
          >
            <Activity className="mr-1.5 h-3.5 w-3.5" />
            <span role="status">{status.label}</span>
          </Badge>
          <Badge variant="outline" className="border-border bg-muted/40">
            <Clock className="mr-1.5 h-3.5 w-3.5" />
            {latestOrder
              ? `Latest order ${formatRelative(latestOrder.createdAt)}`
              : recentOrders.isError
                ? "Latest order unavailable"
                : recentOrders.isLoading
                  ? "Checking latest order"
                  : "No recent orders"}
          </Badge>
        </>
      }
      stats={[
        {
          label: "MTD revenue",
          value: overview
            ? formatCompactCurrency(overview.revenueThisMonth)
            : missingOverview,
          helper: overview
            ? formatChange(overview.revenueChangePct)
            : undefined,
          icon: TrendingUp,
          tone: "emerald",
        },
        {
          label: "Order flow",
          value: overview
            ? overview.ordersThisMonth.toLocaleString()
            : missingOverview,
          helper: overview
            ? `${overview.paidOrdersThisMonth.toLocaleString()} paid this month`
            : undefined,
          icon: ShoppingCart,
          tone: "cyan",
        },
        {
          label: "Customer base",
          value: overview
            ? overview.customersTotal.toLocaleString()
            : missingOverview,
          helper: overview
            ? `${overview.customersNewThisMonth.toLocaleString()} new this month`
            : undefined,
          icon: Users,
          tone: "violet",
        },
        {
          label: "Dashboard checks",
          value: status.label,
          helper: status.helper,
          icon: ShieldCheck,
          tone: operationsHealthy ? "emerald" : "amber",
        },
      ]}
    >
      <FeatureOnboardingWizard
        open={onboardingOpen}
        initialCategoryId={onboardingInitialCategoryId}
        onOpenChange={handleOnboardingOpenChange}
        onComplete={handleOnboardingComplete}
        onNavigate={handleOnboardingNavigate}
      />

      <FeatureCatalogCard
        onboardingStatus={onboardingStatus}
        openOnboarding={openOnboarding}
      />

      <KpiCardsGrid
        isLoading={dashboardOverview.isLoading}
        isError={dashboardOverview.isError}
        errorMessage={dashboardOverview.error?.message}
        onRetry={() => void dashboardOverview.refetch()}
        kpiCards={kpiCards}
      />

      {hasNoOrders &&
      !dashboardOverview.isLoading &&
      !dashboardOverview.isError ? (
        <GettingStartedCard navigate={navigate} />
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <RevenueTrendCard
          chartRange={chartRange}
          setChartRange={setChartRange}
          chartData={chartData}
          isLoading={revenueByDay.isLoading}
          isError={revenueByDay.isError}
          errorMessage={revenueByDay.error?.message}
          onRetry={() => void revenueByDay.refetch()}
        />

        <TopProductsCard
          isLoading={topProductsSummary.isLoading}
          isError={topProductsSummary.isError}
          errorMessage={topProductsSummary.error?.message}
          onRetry={() => void topProductsSummary.refetch()}
          products={visibleTopProducts}
        />
      </div>

      <RecentOrdersCard
        isLoading={recentOrders.isLoading}
        isError={recentOrders.isError}
        errorMessage={recentOrders.error?.message}
        onRetry={() => void recentOrders.refetch()}
        orders={visibleRecentOrders}
        navigate={navigate}
      />
    </DashboardPageShell>
  );
}
