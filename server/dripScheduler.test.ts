import { afterEach, describe, expect, it, vi } from "vitest";

describe("dripScheduler", () => {
  afterEach(() => {
    delete process.env.RESEND_API_KEY;
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it("does not throw on import when RESEND_API_KEY is missing", async () => {
    delete process.env.RESEND_API_KEY;

    await expect(import("./_core/dripScheduler")).resolves.toBeDefined();
  });

  it("returns a graceful error when sending welcome email without RESEND_API_KEY", async () => {
    delete process.env.RESEND_API_KEY;
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const { sendWelcomeEmail } = await import("./_core/dripScheduler");
    const result = await sendWelcomeEmail("test@example.com");

    expect(result).toEqual({
      success: false,
      error: "Welcome email disabled: RESEND_API_KEY is not configured",
    });
    expect(warnSpy).toHaveBeenCalledWith(
      "[Welcome] Welcome email disabled: RESEND_API_KEY is not configured"
    );
  });

  describe("pickDueDrip", () => {
    const HOUR = 60 * 60 * 1000;
    const now = new Date("2026-12-15T12:00:00Z");
    const hoursAgo = (h: number) => new Date(now.getTime() - h * HOUR);

    it("returns nothing before the next drip is due", async () => {
      const { pickDueDrip } = await import("./_core/dripScheduler");
      expect(
        pickDueDrip(
          { createdAt: hoursAgo(10), dripsCompleted: 1, lastDripSentAt: null },
          now
        )
      ).toBeNull();
    });

    it("returns the next drip in order once it is due", async () => {
      const { pickDueDrip } = await import("./_core/dripScheduler");
      expect(
        pickDueDrip(
          { createdAt: hoursAgo(50), dripsCompleted: 1, lastDripSentAt: null },
          now
        )
      ).toEqual({ dripNumber: 2, templateKey: "platformOverview" });
    });

    it("never skips ahead: only the next drip is considered", async () => {
      const { pickDueDrip } = await import("./_core/dripScheduler");
      // 340h old with only the welcome sent: drip 2 was due 292h ago, far past
      // the window, so nothing is sent (in particular not drip 5).
      expect(
        pickDueDrip(
          { createdAt: hoursAgo(340), dripsCompleted: 1, lastDripSentAt: null },
          now
        )
      ).toBeNull();
    });

    it("skips a drip that is overdue past the window", async () => {
      const { pickDueDrip, MAX_HOURS_LATE } = await import(
        "./_core/dripScheduler"
      );
      expect(
        pickDueDrip(
          {
            createdAt: hoursAgo(48 + MAX_HOURS_LATE + 1),
            dripsCompleted: 1,
            lastDripSentAt: null,
          },
          now
        )
      ).toBeNull();
    });

    it("waits the minimum spacing after the previous drip", async () => {
      const { pickDueDrip } = await import("./_core/dripScheduler");
      expect(
        pickDueDrip(
          {
            createdAt: hoursAgo(60),
            dripsCompleted: 1,
            lastDripSentAt: hoursAgo(1),
          },
          now
        )
      ).toBeNull();
    });

    it("returns nothing once all drips are sent", async () => {
      const { pickDueDrip } = await import("./_core/dripScheduler");
      expect(
        pickDueDrip(
          { createdAt: hoursAgo(400), dripsCompleted: 5, lastDripSentAt: null },
          now
        )
      ).toBeNull();
    });
  });

  describe("processPendingDrips", () => {
    const HOUR = 60 * 60 * 1000;

    type Sub = {
      id: number;
      email: string;
      status: "subscribed";
      createdAt: Date;
      dripsCompleted: number;
      lastDripSentAt: Date | null;
    };

    const sub = (id: number, ageHours: number, dripsCompleted = 0): Sub => ({
      id,
      email: `user${id}@example.com`,
      status: "subscribed",
      createdAt: new Date(Date.now() - ageHours * HOUR),
      dripsCompleted,
      lastDripSentAt: null,
    });

    async function setup(candidates: Sub[]) {
      process.env.RESEND_API_KEY = "re_test";
      vi.spyOn(console, "log").mockImplementation(() => {});
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const send = vi
        .fn()
        .mockResolvedValue({ data: { id: "x" }, error: null });
      vi.doMock("resend", () => ({
        Resend: class {
          emails = { send };
        },
      }));
      // sendDripEmail re-reads each subscriber; hand them back in send order.
      const lookups: Sub[] = [];
      const set = vi.fn();
      const db = {
        select: () => ({
          from: () => ({
            where: () => ({
              orderBy: () => ({ limit: async () => candidates }),
              limit: async () => [lookups.shift()],
            }),
          }),
        }),
        update: () => ({
          set: (v: unknown) => {
            set(v);
            return { where: async () => undefined };
          },
        }),
      };
      vi.doMock("./db", () => ({ getDb: async () => db }));
      const mod = await import("./_core/dripScheduler");
      return { mod, send, set, lookups };
    }

    it("sends a long-overdue subscriber nothing and a due one exactly one drip", async () => {
      // A: 2 days old, welcome already sent -> drip 2 due now.
      // B: 30 days old, never sent anything -> missed every window, skipped.
      const a = sub(1, 49, 1);
      const b = sub(2, 24 * 30, 0);
      const { mod, send, lookups } = await setup([b, a]);
      lookups.push(a);

      const result = await mod.processPendingDrips();

      expect(send).toHaveBeenCalledTimes(1);
      expect(send.mock.calls[0][0].to).toBe("user1@example.com");
      expect(result).toMatchObject({ sent: 1, errors: 0 });
    });

    it("never sends one subscriber more than one drip per run", async () => {
      // 49h old with nothing sent: drip 1 and drip 2 are both overdue. The old
      // scheduler sent both in one run; now only the next one goes out.
      const behind = sub(1, 49, 0);
      const { mod, send, lookups } = await setup([behind]);
      lookups.push(behind);

      await mod.processPendingDrips();

      expect(send).toHaveBeenCalledTimes(1);
    });

    it("sends nothing to a subscriber who missed every window", async () => {
      const stale = sub(1, 100, 0);
      const { mod, send } = await setup([stale]);

      await mod.processPendingDrips();

      expect(send).not.toHaveBeenCalled();
    });

    it("stops at the per-run cap", async () => {
      const many = Array.from({ length: 80 }, (_, i) => sub(i + 1, 1, 0));
      const { mod, send, lookups } = await setup(many);
      lookups.push(...many);

      const result = await mod.processPendingDrips();

      expect(send).toHaveBeenCalledTimes(mod.MAX_SENDS_PER_RUN);
      expect(result.sent).toBe(mod.MAX_SENDS_PER_RUN);
    });
  });

  it("records the welcome email as drip 1 so the scheduler does not repeat it", async () => {
    process.env.RESEND_API_KEY = "re_test";
    vi.spyOn(console, "log").mockImplementation(() => {});
    const send = vi.fn().mockResolvedValue({ data: { id: "w" }, error: null });
    vi.doMock("resend", () => ({
      Resend: class {
        emails = { send };
      },
    }));
    const set = vi.fn();
    const db = {
      update: () => ({
        set: (v: unknown) => {
          set(v);
          return { where: async () => undefined };
        },
      }),
    };
    vi.doMock("./db", () => ({ getDb: async () => db }));

    const { sendWelcomeEmail } = await import("./_core/dripScheduler");
    const result = await sendWelcomeEmail("new@example.com");

    expect(result).toEqual({ success: true });
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({ dripsCompleted: 1 })
    );
  });
});
