import { z } from "zod";
import {
  adminProcedure,
  publicRateLimitedProcedure,
  router,
} from "../_core/trpc";
import { publicFormLimiter } from "../_core/rateLimiter";
import {
  COUNTED_TOOLS,
  completionCounts,
  recordCompletion,
} from "../lib/toolUsage";

const tool = z.object({ tool: z.enum(COUNTED_TOOLS) });

export const toolUsageRouter = router({
  completed: publicRateLimitedProcedure(publicFormLimiter, "toolUsage")
    .input(tool)
    .mutation(async ({ input }) => ({
      recorded: await recordCompletion(input.tool),
    })),
  counts: adminProcedure
    .input(tool)
    .query(({ input }) => completionCounts(input.tool)),
});
