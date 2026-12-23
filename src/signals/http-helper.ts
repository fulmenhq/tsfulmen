/**
 * HTTP Signal Endpoint Helper (`AdminSignalEndpoint` / `createSignalEndpoint`)
 *
 * Framework-agnostic scaffold for `POST /admin/signal`.
 * Applications provide authentication, optional rate limiting, and an explicit
 * `dispatch` callback; this helper handles validation, correlation IDs, and
 * audit logging.
 *
 * Security Notice:
 * - Always wire a strong `auth` hook (e.g., mTLS or constant-time bearer token).
 * - Never expose `/admin/signal` to untrusted networks without authentication
 *   and rate limiting.
 */

import { randomBytes, timingSafeEqual } from "node:crypto";
import { CatalogError, resolveSignal } from "@3leaps/sysprims";
import type { SignalDispatcher, SignalLogger, TelemetryEmitter } from "./types.js";

const MAX_CORRELATION_ID_LENGTH = 128;
const MAX_REASON_LENGTH = 512;

/** @internal */
export function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

const DEFAULT_ALLOWED_SIGNAL_IDS = ["hup", "term", "int", "quit", "usr1", "usr2"];

/**
 * Signal request payload.
 */
export interface SignalRequest {
  signal: string;
  reason?: string;
  correlation_id?: string;
}

/**
 * Signal response (success).
 */
export interface SignalResponse {
  status: "accepted";
  signal: string;
  signal_id: string;
  correlation_id: string;
  message: string;
}

/**
 * Signal error response.
 */
export interface SignalErrorResponse {
  status: "error";
  error: string;
  message: string;
  valid_signals?: string[];
}

/**
 * Authentication result.
 */
export interface AuthResult {
  authenticated: boolean;
  identity?: string;
  reason?: string;
}

/**
 * Rate limit result.
 */
export interface RateLimitResult {
  allowed: boolean;
  remaining?: number;
  reset_at?: number;
}

/**
 * Authentication hook function.
 */
export type AuthHook = (req: unknown) => Promise<AuthResult> | AuthResult;

/**
 * Rate limiting hook function.
 */
export type RateLimitHook = (
  identity: string,
  signal: string,
) => Promise<RateLimitResult> | RateLimitResult;

/**
 * Signal endpoint options.
 */
export interface SignalEndpointOptions {
  /**
   * Explicit application dispatcher callback invoked after auth, validation,
   * and rate limiting succeed.
   */
  dispatch: SignalDispatcher;

  /**
   * Authentication hook (required).
   */
  auth: AuthHook;

  /**
   * Rate limiting hook (optional).
   */
  rateLimit?: RateLimitHook;

  /**
   * Logger for endpoint audit events.
   */
  logger?: SignalLogger;

  /**
   * Telemetry emitter.
   */
  telemetry?: TelemetryEmitter;

  /**
   * Allowed signal names or IDs (default: standard catalog signals).
   */
  allowedSignals?: string[];
}

/**
 * Handler function returned by `createSignalEndpoint`.
 */
export type SignalEndpointHandler = (
  payload: SignalRequest,
  req: unknown,
) => Promise<(SignalResponse | SignalErrorResponse) & { statusCode?: number }>;

/** @internal */
export function sanitizeLogField(value: string, maxLen: number): string {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    out += code < 0x20 || code === 0x7f ? " " : value[i];
  }
  const cleaned = out.trim();
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

function validateCorrelationId(raw: unknown): { ok: true; value: string } | { ok: false } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: generateCorrelationId() };
  }
  if (typeof raw !== "string") {
    return { ok: false };
  }
  if (hasControlChars(raw)) {
    return { ok: false };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_CORRELATION_ID_LENGTH) {
    return { ok: false };
  }
  return { ok: true, value: trimmed };
}

function generateCorrelationId(): string {
  return `sig-${Date.now()}-${randomBytes(4).toString("hex")}`;
}

function resolveAllowedCatalogEntries(allowedSignals?: string[]): Map<string, string> {
  const source = allowedSignals ?? DEFAULT_ALLOWED_SIGNAL_IDS;
  const map = new Map<string, string>();
  for (const raw of source) {
    const entry = resolveSignal(raw);
    const sigName = entry.name.startsWith("SIG") ? entry.name : `SIG${entry.name}`;
    map.set(entry.id, sigName);
  }
  return map;
}

/**
 * Class wrapper mirroring `rsfulmen` / `gofulmen` `AdminSignalEndpoint`.
 */
export class AdminSignalEndpoint {
  private readonly handler: SignalEndpointHandler;

  constructor(options: SignalEndpointOptions) {
    this.handler = createSignalEndpoint(options);
  }

  /**
   * Process one `POST /admin/signal` request payload and framework request.
   */
  public handle(
    payload: SignalRequest,
    req: unknown,
  ): Promise<(SignalResponse | SignalErrorResponse) & { statusCode?: number }> {
    return this.handler(payload, req);
  }
}

/**
 * Create a framework-agnostic signal endpoint handler.
 *
 * Validates authentication, payload fields, catalog signal membership, and
 * optional rate limits, emits audit logs/telemetry, and invokes `options.dispatch`.
 */
export function createSignalEndpoint(options: SignalEndpointOptions): SignalEndpointHandler {
  const { dispatch, auth, rateLimit, logger, telemetry, allowedSignals } = options;
  // Validate and resolve allowedSignals eagerly at construction so misconfigured
  // signal names fail fast with CatalogError instead of on the first request.
  const allowedMap = resolveAllowedCatalogEntries(allowedSignals);
  const validSignalNames = Array.from(allowedMap.values());

  return async (payload: SignalRequest, req: unknown) => {
    const corr = validateCorrelationId(payload?.correlation_id);
    if (!corr.ok) {
      if (logger) {
        logger.warn("Signal endpoint: invalid correlation_id");
      }
      return {
        status: "error",
        error: "invalid_request",
        message: "correlation_id must be a non-empty printable string (max 128 chars)",
        statusCode: 400,
      };
    }
    const correlationId = corr.value;

    // Authenticate request first
    const authResult = await auth(req);
    if (!authResult.authenticated) {
      if (logger) {
        logger.warn("Signal endpoint: authentication failed", {
          correlation_id: correlationId,
          reason: authResult.reason
            ? sanitizeLogField(authResult.reason, MAX_REASON_LENGTH)
            : undefined,
        });
      }
      if (telemetry) {
        telemetry.emit("fulmen.signal.http_endpoint.auth_failed", {
          correlation_id: correlationId,
        });
      }
      return {
        status: "error",
        error: "authentication_failed",
        message: "Authentication required",
        statusCode: 401,
      };
    }

    const identity = sanitizeLogField(authResult.identity || "unknown", MAX_CORRELATION_ID_LENGTH);

    // Validate signal field
    if (!payload || typeof payload.signal !== "string" || payload.signal.trim().length === 0) {
      if (logger) {
        logger.warn("Signal endpoint: missing signal", {
          correlation_id: correlationId,
          identity,
        });
      }
      return {
        status: "error",
        error: "invalid_request",
        message: "Signal name is required",
        statusCode: 400,
      };
    }

    let resolvedId: string;
    let resolvedName: string;
    try {
      const entry = resolveSignal(payload.signal);
      resolvedId = entry.id;
      resolvedName = entry.name.startsWith("SIG") ? entry.name : `SIG${entry.name}`;
    } catch (error) {
      if (error instanceof CatalogError) {
        if (logger) {
          logger.warn("Signal endpoint: unknown signal rejected", {
            correlation_id: correlationId,
            identity,
            signal: sanitizeLogField(payload.signal, 64),
          });
        }
        return {
          status: "error",
          error: "invalid_signal",
          message: `Signal is not recognized. Valid signals: ${validSignalNames.join(", ")}`,
          valid_signals: validSignalNames,
          statusCode: 400,
        };
      }
      throw error;
    }

    if (!allowedMap.has(resolvedId)) {
      if (logger) {
        logger.warn("Signal endpoint: disallowed signal rejected", {
          correlation_id: correlationId,
          identity,
          signal: resolvedName,
        });
      }
      return {
        status: "error",
        error: "invalid_signal",
        message: `Signal '${resolvedName}' is not allowed. Valid signals: ${validSignalNames.join(", ")}`,
        valid_signals: validSignalNames,
        statusCode: 400,
      };
    }

    // Check rate limit
    if (rateLimit) {
      const rateLimitResult = await rateLimit(identity, resolvedName);
      if (!rateLimitResult.allowed) {
        if (logger) {
          logger.warn("Signal endpoint: rate limit exceeded", {
            correlation_id: correlationId,
            identity,
            signal: resolvedName,
          });
        }
        if (telemetry) {
          telemetry.emit("fulmen.signal.http_endpoint.rate_limited", {
            correlation_id: correlationId,
            signal: resolvedName,
          });
        }
        return {
          status: "error",
          error: "rate_limit_exceeded",
          message: "Rate limit exceeded. Please try again later.",
          statusCode: 429,
        };
      }
    }

    const sanitizedReason =
      typeof payload.reason === "string"
        ? sanitizeLogField(payload.reason, MAX_REASON_LENGTH)
        : undefined;

    if (logger) {
      logger.info("Signal endpoint: signal accepted", {
        correlation_id: correlationId,
        identity,
        signal: resolvedName,
        signal_id: resolvedId,
        reason: sanitizedReason,
      });
    }
    if (telemetry) {
      telemetry.emit("fulmen.signal.http_endpoint.signal_received", {
        correlation_id: correlationId,
        signal: resolvedName,
      });
    }

    // Dispatch asynchronously so handlers that initiate shutdown do not block the 202 response.
    void Promise.resolve()
      .then(() =>
        dispatch(resolvedId, {
          signal: resolvedName,
          signalId: resolvedId,
          correlationId,
          identity,
          reason: sanitizedReason,
        }),
      )
      .catch((error) => {
        if (logger) {
          const rawMsg = error instanceof Error ? error.message : String(error);
          logger.warn("Signal endpoint: dispatcher failed", {
            correlation_id: correlationId,
            signal: resolvedName,
            error: sanitizeLogField(rawMsg, MAX_REASON_LENGTH),
          });
        }
      });

    return {
      status: "accepted",
      signal: resolvedName,
      signal_id: resolvedId,
      correlation_id: correlationId,
      message: "Signal will be processed asynchronously",
      statusCode: 202,
    };
  };
}

/**
 * Create a constant-time bearer token auth hook.
 *
 * Uses `crypto.timingSafeEqual` on UTF-8 byte buffers so token comparison does
 * not leak timing information. For production, prefer mTLS or short-lived tokens.
 */
export function createBearerTokenAuth(expectedToken: string): AuthHook {
  const expectedBuf = Buffer.from(expectedToken, "utf8");

  return (req: unknown) => {
    const headers = (req as { headers?: Record<string, unknown> })?.headers;
    const authHeader = headers?.authorization ?? headers?.Authorization;

    if (typeof authHeader !== "string" || authHeader.length === 0) {
      return {
        authenticated: false,
        reason: "Missing Authorization header",
      };
    }

    const [scheme, token, ...rest] = authHeader.split(" ");
    if (scheme !== "Bearer" || !token || rest.length > 0) {
      return {
        authenticated: false,
        reason: "Invalid bearer token",
      };
    }

    const actualBuf = Buffer.from(token, "utf8");
    if (
      expectedBuf.length === 0 ||
      actualBuf.length !== expectedBuf.length ||
      !timingSafeEqual(actualBuf, expectedBuf)
    ) {
      return {
        authenticated: false,
        reason: "Invalid bearer token",
      };
    }

    return {
      authenticated: true,
      identity: "bearer-token-user",
    };
  };
}

/**
 * Create a bounded in-memory sliding-window rate limiter.
 *
 * @param requestsPerMinute - Positive integer maximum requests per minute per identity
 * @param maxEntries - Maximum tracked identities before evicting expired/oldest keys (default: 10000)
 */
export function createSimpleRateLimiter(
  requestsPerMinute: number,
  maxEntries = 10_000,
): RateLimitHook {
  if (!Number.isInteger(requestsPerMinute) || requestsPerMinute <= 0) {
    throw new RangeError("requestsPerMinute must be a positive integer");
  }
  if (!Number.isInteger(maxEntries) || maxEntries <= 0) {
    throw new RangeError("maxEntries must be a positive integer");
  }

  const requests = new Map<string, number[]>();
  const windowMs = 60000;

  return (identity: string) => {
    const now = Date.now();
    let timestamps = requests.get(identity) || [];
    timestamps = timestamps.filter((ts) => now - ts < windowMs);

    if (timestamps.length === 0) {
      requests.delete(identity);
    }

    if (timestamps.length >= requestsPerMinute) {
      requests.set(identity, timestamps);
      const oldestTimestamp = Math.min(...timestamps);
      return {
        allowed: false,
        remaining: 0,
        reset_at: oldestTimestamp + windowMs,
      };
    }

    // Evict expired keys (and oldest key if still at cap) before inserting a new identity.
    if (!requests.has(identity) && requests.size >= maxEntries) {
      for (const [key, list] of requests) {
        const active = list.filter((ts) => now - ts < windowMs);
        if (active.length === 0) {
          requests.delete(key);
        } else {
          requests.set(key, active);
        }
      }
      if (requests.size >= maxEntries) {
        const oldestKey = requests.keys().next().value;
        if (oldestKey !== undefined) {
          requests.delete(oldestKey);
        }
      }
    }

    timestamps.push(now);
    requests.set(identity, timestamps);

    return {
      allowed: true,
      remaining: requestsPerMinute - timestamps.length,
      reset_at: now + windowMs,
    };
  };
}
