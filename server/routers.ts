import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { getTenantPrimaryProduct } from "./db";
import { analyticsRouter } from "./routers/analytics";
import { integrationsRouter } from "./routers/integrations";
import { ordersRouter } from "./routers/orders";
import { productsRouter } from "./routers/products";
import { tenantRouter } from "./routers/tenant";
import { subscriptionRouter } from "./routers/subscription";
import { teamRouter } from "./routers/team";
import { socialRouter } from "./routers/social";
import { referralRouter } from "./routers/referral";
import { leadsRouter } from "./routers/leads";
import { routePulseRouter } from "./routers/routePulse";
import { automationRouter } from "./routers/automation";
import { notificationsRouter } from "./routers/notifications";
import { themesRouter } from "./routers/themes";
import { rewardsRouter } from "./routers/rewards";
import { metaRouter } from "./routers/meta";
import { revenueStreamsRouter } from "./routers/revenueStreams";
import { affiliatesRouter } from "./routers/affiliates";
import { shopifyStoresRouter } from "./routers/shopifyStores";
import { syncMonitorRouter } from "./routers/syncMonitor";
import { sovereignRouter } from "./routers/sovereign";
import { moneyManagerRouter } from "./routers/moneyManager";
import { gamificationRouter } from "./routers/gamification";
import { socialFriendsRouter } from "./routers/socialFriends";
import { mobileAutomationRouter } from "./routers/mobileAutomation";
import { capiRouter } from "./routers/capi";
import { aiRouter } from "./routers/ai";
import { emailRouter } from "./routers/email";
import { documentChatRouter } from "./routers/documentChat";
import { governanceRouter } from "./routers/governance";
import { claudeGovernanceRouter } from "./routers/claudeGovernance";
import { contactRouter } from "./routers/contact";
import { mcpRouter } from "./routers/mcp";
import { userRouter } from "./routers/user";
import { gigWorkerRouter } from "./routers/gigWorker";
import { developerRouter } from "./routers/developer";
import { clippersRouter } from "./routers/clippers";
import { seoRouter } from "./routers/seo";
import { cliRouter } from "./routers/cli";
import { dealflowRouter } from "./routers/dealflow";
import { shopifyThemeRouter } from "./routers/shopifyTheme";
import { terpforgeRouter } from "./routers/terpforge";
import { knowledgeGraphRouter } from "./routers/knowledgeGraph";
import { pixelforgeRouter } from "./routers/pixelforge";
import { customersRouter } from "./routers/customers";
import { discountsRouter } from "./routers/discounts";
import { masterControlRouter } from "./routers/masterControl";
import { kaiCreditsRouter } from "./routers/kaiCredits";
import { apiKeysRouter } from "./routers/apiKeys";
import { sandboxRouter } from "./routers/sandbox";
import { clipsToolkitRouter } from "./routers/clipsToolkit";
import { discoverabilityRouter } from "./routers/discoverability";
import { voiceRouter } from "./routers/voice";
import { connectedAccountsRouter } from "./routers/connectedAccounts";
import { trackingRouter } from "./routers/tracking";
import { surveysRouter } from "./routers/surveys";
import { toolUsageRouter } from "./routers/toolUsage";

import { financialConnectionsRouter } from "./routers/financialConnections";
import { workRecordsRouter } from "./routers/workRecords";
import { workInsightsRouter } from "./routers/workInsights";
import { workExpensesRouter } from "./routers/workExpenses";
import { workHistoryRouter } from "./routers/workHistory";

export const appRouter = router({
  financialConnections: financialConnectionsRouter,
  workRecords: workRecordsRouter,
  workInsights: workInsightsRouter,
  workExpenses: workExpensesRouter,
  workHistory: workHistoryRouter,
  system: systemRouter,
  toolUsage: toolUsageRouter,

  auth: router({
    me: publicProcedure.query(async opts => {
      const u = opts.ctx.user;
      if (!u) return null;
      // Resolve the workspace's primary product so the client can drive
      // gig-vs-commerce routing/nav from data. New users without a tenant are
      // gig-operators by default (gig is the primary product).
      const primaryProduct =
        u.tenantId != null
          ? await getTenantPrimaryProduct(u.tenantId)
          : ("gig" as const);
      return {
        id: u.id,
        openId: u.openId,
        tenantId: u.tenantId,
        email: u.email,
        name: u.name,
        username: u.username,
        role: u.role,
        loginMethod: u.loginMethod,
        emailVerified: u.emailVerified,
        passwordChangedAt: u.passwordChangedAt,
        hasPassword: !!u.passwordHash,
        primaryProduct,
      };
    }),
    logout: publicProcedure.mutation(({ ctx }) => {
      // ctx.res is only available in the Express adapter (local/Docker).
      // In the Netlify fetch adapter ctx.res is undefined; the cookie is
      // cleared by the /api/auth/logout non-tRPC route instead.
      if (ctx.res && typeof ctx.res.clearCookie === "function") {
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      }
      return { success: true } as const;
    }),
  }),

  tenant: tenantRouter,
  products: productsRouter,
  orders: ordersRouter,
  analytics: analyticsRouter,
  integrations: integrationsRouter,
  subscription: subscriptionRouter,
  team: teamRouter,
  social: socialRouter,
  referral: referralRouter,
  leads: leadsRouter,
  routePulse: routePulseRouter,
  automation: automationRouter,
  notifications: notificationsRouter,
  themes: themesRouter,
  rewards: rewardsRouter,
  meta: metaRouter,
  revenueStreams: revenueStreamsRouter,
  affiliates: affiliatesRouter,
  shopifyStores: shopifyStoresRouter,
  syncMonitor: syncMonitorRouter,
  sovereign: sovereignRouter,
  moneyManager: moneyManagerRouter,
  gamification: gamificationRouter,
  socialFriends: socialFriendsRouter,
  mobileAutomation: mobileAutomationRouter,
  capi: capiRouter,
  ai: aiRouter,
  mcp: mcpRouter,
  email: emailRouter,
  documentChat: documentChatRouter,
  governance: governanceRouter,
  claudeGovernance: claudeGovernanceRouter,
  contact: contactRouter,
  user: userRouter,
  gigWorker: gigWorkerRouter,
  developer: developerRouter,
  clippers: clippersRouter,
  seo: seoRouter,
  cli: cliRouter,
  dealflow: dealflowRouter,
  shopifyTheme: shopifyThemeRouter,
  terpforge: terpforgeRouter,
  knowledgeGraph: knowledgeGraphRouter,
  pixelforge: pixelforgeRouter,

  customers: customersRouter,

  discounts: discountsRouter,
  masterControl: masterControlRouter,
  kaiCredits: kaiCreditsRouter,
  apiKeys: apiKeysRouter,
  sandbox: sandboxRouter,
  clipsToolkit: clipsToolkitRouter,
  discoverability: discoverabilityRouter,
  voice: voiceRouter,
  connectedAccounts: connectedAccountsRouter,
  tracking: trackingRouter,
  surveys: surveysRouter,
});

export type AppRouter = typeof appRouter;
