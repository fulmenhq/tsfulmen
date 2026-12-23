/**
 * Tests for AdminSignalEndpoint / createSignalEndpoint, createBearerTokenAuth,
 * and createSimpleRateLimiter.
 */

import { describe, expect, it, vi } from "vitest";
import {
  AdminSignalEndpoint,
  createBearerTokenAuth,
  createSignalEndpoint,
  createSimpleRateLimiter,
  type SignalDispatchMetadata,
} from "../index.js";

describe("AdminSignalEndpoint & createSignalEndpoint", () => {
  it("authenticates, validates signal, and invokes explicit dispatch callback", async () => {
    const calls: Array<{ signalId: string; meta: SignalDispatchMetadata }> = [];
    const endpoint = new AdminSignalEndpoint({
      dispatch: (signalId, meta) => {
        calls.push({ signalId, meta });
      },
      auth: () => ({ authenticated: true, identity: "ops-admin" }),
    });

    const res = await endpoint.handle(
      { signal: "hup", reason: "reload config", correlation_id: "req-123" },
      {},
    );

    expect(res.statusCode).toBe(202);
    expect(res.status).toBe("accepted");
    if (res.status === "accepted") {
      expect(res.signal).toBe("SIGHUP");
      expect(res.signal_id).toBe("hup");
      expect(res.correlation_id).toBe("req-123");
    }

    await new Promise((r) => setTimeout(r, 10));
    expect(calls).toHaveLength(1);
    expect(calls[0].signalId).toBe("hup");
    expect(calls[0].meta).toEqual({
      signal: "SIGHUP",
      signalId: "hup",
      correlationId: "req-123",
      identity: "ops-admin",
      reason: "reload config",
    });
  });

  it("rejects unauthenticated requests with 401 without calling dispatch", async () => {
    const dispatch = vi.fn();
    const handler = createSignalEndpoint({
      dispatch,
      auth: () => ({ authenticated: false, reason: "bad token" }),
    });

    const res = await handler({ signal: "SIGTERM" }, {});
    expect(res.statusCode).toBe(401);
    expect(res.status).toBe("error");
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("rejects control characters in correlation_id with 400", async () => {
    const dispatch = vi.fn();
    const handler = createSignalEndpoint({
      dispatch,
      auth: () => ({ authenticated: true, identity: "ops" }),
    });

    const res = await handler({ signal: "SIGTERM", correlation_id: "bad\nid" }, {});
    expect(res.statusCode).toBe(400);
    expect(res.status).toBe("error");
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("rejects unknown and disallowed signals with 400", async () => {
    const dispatch = vi.fn();
    const handler = createSignalEndpoint({
      dispatch,
      auth: () => ({ authenticated: true, identity: "ops" }),
      allowedSignals: ["SIGHUP", "SIGTERM"],
    });

    const unknown = await handler({ signal: "SIGNOPE" }, {});
    expect(unknown.statusCode).toBe(400);
    expect(unknown.status).toBe("error");

    const disallowed = await handler({ signal: "SIGUSR1" }, {});
    expect(disallowed.statusCode).toBe(400);
    expect(disallowed.status).toBe("error");
    expect(dispatch).not.toHaveBeenCalled();

    // Misconfigured allowedSignals fails fast at endpoint construction.
    expect(() =>
      createSignalEndpoint({
        dispatch,
        auth: () => ({ authenticated: true, identity: "ops" }),
        allowedSignals: ["SIGNOPE"],
      }),
    ).toThrow();

    // Default allowlist matches rsfulmen (excludes pipe and alrm).
    const defaultHandler = createSignalEndpoint({
      dispatch,
      auth: () => ({ authenticated: true, identity: "ops" }),
    });
    expect((await defaultHandler({ signal: "SIGPIPE" }, {})).statusCode).toBe(400);
    expect((await defaultHandler({ signal: "SIGALRM" }, {})).statusCode).toBe(400);
  });

  it("enforces rate limiting with 429", async () => {
    const dispatch = vi.fn();
    const rateLimit = createSimpleRateLimiter(1);
    const handler = createSignalEndpoint({
      dispatch,
      auth: () => ({ authenticated: true, identity: "client-1" }),
      rateLimit,
    });

    const first = await handler({ signal: "SIGHUP" }, {});
    expect(first.statusCode).toBe(202);

    const second = await handler({ signal: "SIGHUP" }, {});
    expect(second.statusCode).toBe(429);
    expect(second.status).toBe("error");
  });

  it("sanitizes control characters in logged reason", async () => {
    const logger = { info: vi.fn(), warn: vi.fn() };
    const handler = createSignalEndpoint({
      dispatch: () => {},
      auth: () => ({ authenticated: true, identity: "ops" }),
      logger,
    });

    await handler({ signal: "SIGHUP", reason: "line1\r\nline2" }, {});
    expect(logger.info).toHaveBeenCalledWith(
      "Signal endpoint: signal accepted",
      expect.objectContaining({ reason: "line1  line2" }),
    );
  });

  it("createBearerTokenAuth validates exact token in constant time", async () => {
    const auth = createBearerTokenAuth("secret-token-value");

    expect(await auth({ headers: {} })).toMatchObject({ authenticated: false });
    expect(await auth({ headers: { authorization: "Basic abc" } })).toMatchObject({
      authenticated: false,
    });
    expect(await auth({ headers: { authorization: "Bearer wrong" } })).toMatchObject({
      authenticated: false,
    });
    expect(
      await auth({ headers: { authorization: "Bearer secret-token-value extra" } }),
    ).toMatchObject({ authenticated: false });
    expect(await auth({ headers: { authorization: "Bearer secret-token-value" } })).toMatchObject({
      authenticated: true,
      identity: "bearer-token-user",
    });
    expect(await auth({ headers: { authorization: ["Bearer secret-token-value"] } })).toMatchObject(
      { authenticated: false },
    );
  });

  it("createSimpleRateLimiter rejects non-positive limits and bounds tracked identities", async () => {
    expect(() => createSimpleRateLimiter(0)).toThrow(RangeError);
    expect(() => createSimpleRateLimiter(-5)).toThrow(RangeError);
    expect(() => createSimpleRateLimiter(10, 0)).toThrow(RangeError);

    const limiter = createSimpleRateLimiter(1, 2);
    expect((await limiter("id-1", "SIGHUP")).allowed).toBe(true);
    expect((await limiter("id-2", "SIGHUP")).allowed).toBe(true);
    // Adding a 3rd identity evicts the oldest entry ("id-1") to honor maxEntries=2.
    expect((await limiter("id-3", "SIGHUP")).allowed).toBe(true);
    expect((await limiter("id-2", "SIGHUP")).allowed).toBe(false);
  });
});
