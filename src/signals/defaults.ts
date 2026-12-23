/**
 * Fulmen default signal policy helpers and guarded signal-glob helper.
 *
 * Mirrors `rsfulmen` v0.5.0 and `gofulmen` v0.4.0 default policy shapes
 * (Crucible signal-handling standard).
 */

import {
  SignalManager,
  type SignalManagerPolicy,
  SysprimsError,
  SysprimsErrorCode,
  signalManagerDoubleTapDefaults,
  matchSignalNames as sysprimsMatchSignalNames,
} from "@3leaps/sysprims";

/**
 * Default SIGINT graceful-shutdown deadline in milliseconds (5 seconds).
 */
export const FULMEN_DEFAULT_INT_GRACE_MS = 5_000;

/**
 * Default SIGTERM graceful-shutdown deadline in milliseconds (30 seconds).
 */
export const FULMEN_DEFAULT_TERM_GRACE_MS = 30_000;

/**
 * Maximum allowed length for signal glob patterns passed to `matchSignalNames`.
 */
export const MAX_SIGNAL_GLOB_PATTERN = 64;

/**
 * Build the standard Fulmen signal manager policy.
 *
 * - Subscribes `["int", "term", "hup"]` on Unix and `["int", "term"]` on Windows.
 * - Enables catalog SIGINT double-tap (`2000ms` window, exit code `130`).
 * - Configures grace deadlines (`int: 5000ms`, `term: 30000ms`).
 *
 * Note: Unlike bare `new SignalManager()`, which uses sysprims opt-in defaults
 * (no grace deadline, no double-tap, no exit adapter), pairing this policy with
 * `fulmenDefaultManager()` installs a `process.exit` adapter so expired grace
 * deadlines and SIGINT double-taps terminate the process.
 */
export function fulmenDefaultPolicy(): SignalManagerPolicy {
  const subscriptions = process.platform === "win32" ? ["int", "term"] : ["int", "term", "hup"];
  return {
    subscriptions,
    double_tap: signalManagerDoubleTapDefaults(),
    grace_ms: {
      int: FULMEN_DEFAULT_INT_GRACE_MS,
      term: FULMEN_DEFAULT_TERM_GRACE_MS,
    },
  };
}

/**
 * Construct a `SignalManager` configured with `fulmenDefaultPolicy()` and a
 * `process.exit` exit adapter.
 *
 * Construction is inert: no OS signal listeners are attached until `.start()`
 * is called. Call `.close()` (or use `using`) for idempotent teardown.
 */
export function fulmenDefaultManager(): SignalManager {
  const manager = new SignalManager(fulmenDefaultPolicy());
  manager.setExitAdapter((code) => {
    process.exit(code);
  });
  return manager;
}

/**
 * Match catalog signal names against a glob pattern, enforcing the Fulmen
 * `MAX_SIGNAL_GLOB_PATTERN` (64-character) input guard before delegating to
 * `@3leaps/sysprims`.
 */
export function matchSignalNames(pattern: string): string[] {
  if (typeof pattern !== "string") {
    throw new SysprimsError(SysprimsErrorCode.InvalidArgument, "pattern must be a string");
  }
  if (pattern.length > MAX_SIGNAL_GLOB_PATTERN) {
    throw new SysprimsError(
      SysprimsErrorCode.InvalidArgument,
      `pattern exceeds maximum length of ${MAX_SIGNAL_GLOB_PATTERN} characters`,
    );
  }
  return sysprimsMatchSignalNames(pattern);
}
