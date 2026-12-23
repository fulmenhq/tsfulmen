/**
 * Tests for config reload helpers, config reload HTTP endpoint, and control
 * discovery HTTP endpoint.
 */

import { describe, expect, it, vi } from "vitest";
import type { Identity } from "../../appidentity/types.js";
import {
  ConfigReloadTracker,
  createConfigReloadEndpoint,
  createConfigReloadHandler,
  createControlDiscoveryEndpoint,
} from "../index.js";

describe("Config Reload & Control Discovery Adapters", () => {
  it("createConfigReloadHandler validates before invoking onValidated", async () => {
    const onValidated = vi.fn();
    const validHandler = createConfigReloadHandler({
      loader: async () => ({ port: 8080 }),
      validator: () => ({ valid: true }),
      onValidated,
      testMode: true,
    });

    await validHandler();
    expect(onValidated).toHaveBeenCalledWith({ port: 8080 });

    const invalidOnValidated = vi.fn();
    const invalidHandler = createConfigReloadHandler({
      loader: async () => ({ port: -1 }),
      validator: () => ({ valid: false, errors: [{ path: "/port", message: "must be > 0" }] }),
      onValidated: invalidOnValidated,
      testMode: true,
    });

    await invalidHandler();
    expect(invalidOnValidated).not.toHaveBeenCalled();
  });

  it("ConfigReloadTracker triggers threshold alert and resets on success", () => {
    const logger = { info: vi.fn(), warn: vi.fn() };
    const tracker = new ConfigReloadTracker({ maxFailures: 2, logger });

    expect(tracker.recordFailure()).toBe(false);
    expect(tracker.getFailureCount()).toBe(1);
    expect(tracker.recordFailure()).toBe(true);
    expect(logger.warn).toHaveBeenCalledTimes(1);

    tracker.recordSuccess();
    expect(tracker.getFailureCount()).toBe(0);
    expect(tracker.getLastFailureTime()).toBeNull();
  });

  it("createConfigReloadEndpoint handles auth, validation, and reload", async () => {
    const onReload = vi.fn();
    const endpoint = createConfigReloadEndpoint({
      loader: async () => ({ enabled: true }),
      validator: (cfg) => ({ valid: Boolean(cfg.enabled) }),
      onReload,
      auth: () => ({ authenticated: true, identity: "ops" }),
    });

    const ok = await endpoint({ reason: "rollout" }, {});
    expect(ok.statusCode).toBe(200);
    expect(ok.status).toBe("reloaded");
    expect(onReload).toHaveBeenCalledWith({ enabled: true });

    const badCorr = await endpoint({ correlation_id: "bad\nid" }, {});
    expect(badCorr.statusCode).toBe(400);
  });

  it("createControlDiscoveryEndpoint returns service metadata and endpoints", async () => {
    const identity = {
      app: {
        binary_name: "demo-svc",
        vendor: "fulmenhq",
        env_prefix: "DEMO_",
        config_name: "demo",
        description: "Demo service",
      },
      metadata: {
        project_url: "https://example.com",
      },
    } as Identity;

    const endpoint = createControlDiscoveryEndpoint({
      identity,
      version: "1.2.3",
      endpoints: [{ method: "POST", path: "/admin/signal" }],
      auth: () => ({ authenticated: true, identity: "ops" }),
      authSummary: "Bearer token",
    });

    const res = await endpoint({});
    expect(res.statusCode).toBe(200);
    expect(res.status).toBe("ok");
    if (res.status === "ok") {
      expect(res.service.name).toBe("demo-svc");
      expect(res.endpoints).toHaveLength(1);
    }
  });
});
