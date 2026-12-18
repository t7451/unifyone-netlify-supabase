import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import { endpointReference } from "./routers/developer/developer.service";

describe("developer API reference", () => {
  it("lists routes and methods exposed by the application router", () => {
    const reference = endpointReference();
    expect(reference.baseUrl).toBe("/api/trpc");
    const procedures = reference.namespaces.flatMap(group => group.procedures);
    const router = appRouter._def.procedures;
    const mismatches = procedures.filter(
      entry => router[entry.name]?._def.type !== entry.type
    );
    expect(mismatches).toEqual([]);
  });
});
