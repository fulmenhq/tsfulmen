/**
 * Tests for Fulmen default-policy helpers, guarded matchSignalNames, and
 * SignalManager lifecycle delegation via @3leaps/sysprims.
 */

import { describe, expect, it } from "vitest";
import {
  FULMEN_DEFAULT_INT_GRACE_MS,
  FULMEN_DEFAULT_TERM_GRACE_MS,
  fulmenDefaultManager,
  fulmenDefaultPolicy,
  MAX_SIGNAL_GLOB_PATTERN,
  matchSignalNames,
  SignalManager,
  SignalManagerError,
  SysprimsError,
  SysprimsErrorCode,
  signalManagerDoubleTapDefaults,
} from "../index.js";

describe("Fulmen Default Signal Policy & Manager", () => {
  it("exports canonical grace constants", () => {
    expect(FULMEN_DEFAULT_INT_GRACE_MS).toBe(5_000);
    expect(FULMEN_DEFAULT_TERM_GRACE_MS).toBe(30_000);
    expect(MAX_SIGNAL_GLOB_PATTERN).toBe(64);
  });

  it("fulmenDefaultPolicy matches Crucible and rsfulmen/gofulmen defaults", () => {
    const policy = fulmenDefaultPolicy();
    const expectedSubs = process.platform === "win32" ? ["int", "term"] : ["int", "term", "hup"];
    expect(policy.subscriptions).toEqual(expectedSubs);
    expect(policy.double_tap).toEqual(signalManagerDoubleTapDefaults());
    expect(policy.double_tap).toEqual({ window_ms: 2000, exit_code: 130 });
    expect(policy.grace_ms).toEqual({
      int: 5_000,
      term: 30_000,
    });
  });

  it("fulmenDefaultManager is inert on construction and tears down cleanly", async () => {
    const before = process.listenerCount("SIGTERM");
    const mgr = fulmenDefaultManager();
    expect(process.listenerCount("SIGTERM")).toBe(before);

    const readiness = mgr.start();
    expect(readiness.subscribed).toContain("int");
    expect(readiness.subscribed).toContain("term");
    if (process.platform !== "win32") {
      expect(readiness.subscribed).toContain("hup");
    }
    expect(process.listenerCount("SIGTERM")).toBe(before + 1);

    mgr.close();
    await mgr.wait();
    expect(process.listenerCount("SIGTERM")).toBe(before);
    expect(mgr.state().phase).toBe("stopped");
  });

  it("supports Symbol.dispose and rejects unsubscribed signals", () => {
    const mgr = new SignalManager({ subscriptions: ["term"] });
    expect(() => mgr.on("int", () => {})).toThrow(SignalManagerError);
    try {
      mgr.on("int", () => {});
    } catch (err) {
      expect((err as SignalManagerError).reasonCode).toBe("not_subscribed");
    }

    mgr.start();
    mgr[Symbol.dispose]();
    expect(mgr.state().phase).toBe("stopped");
  });

  it("matchSignalNames enforces MAX_SIGNAL_GLOB_PATTERN (64) guard", () => {
    const matched = matchSignalNames("SIGUSR*");
    expect(matched).toContain("SIGUSR1");
    expect(matched).toContain("SIGUSR2");

    const atLimit = "*".repeat(MAX_SIGNAL_GLOB_PATTERN);
    expect(() => matchSignalNames(atLimit)).not.toThrow();

    const overLimit = "*".repeat(MAX_SIGNAL_GLOB_PATTERN + 1);
    let caught: unknown;
    try {
      matchSignalNames(overLimit);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(SysprimsError);
    expect((caught as SysprimsError).code).toBe(SysprimsErrorCode.InvalidArgument);
  });
});
