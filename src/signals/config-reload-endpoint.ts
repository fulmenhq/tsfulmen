/**
 * HTTP Config Reload Endpoint Helper
 *
 * Framework-agnostic scaffold for `POST /admin/config/reload`.
 */

import { randomBytes } from "node:crypto";
import {
  type AuthHook,
  type AuthResult,
  hasControlChars,
  type RateLimitResult,
  sanitizeLogField,
} from "./http-helper.js";
import type { ConfigLoader, ConfigValidator } from "./reload.js";
import type { SignalLogger, TelemetryEmitter } from "./types.js";

const MAX_CORRELATION_ID_LENGTH = 128;
const MAX_REASON_LENGTH = 512;

export interface ConfigReloadRequest {
  reason?: string;
  correlation_id?: string;
}

export interface ConfigReloadResponse {
  status: "reloaded";
  correlation_id: string;
  message: string;
}

export interface ConfigReloadErrorResponse {
  status: "error";
  error: string;
  message: string;
  validation_errors?: Array<{ path: string; message: string }>;
}

export type ConfigReloadRateLimitHook = (
  identity: string,
) => Promise<RateLimitResult> | RateLimitResult;

export interface ConfigReloadEndpointOptions<T = unknown> {
  loader: ConfigLoader<T>;
  validator?: ConfigValidator<T>;
  onReload?: (config: T) => Promise<void> | void;

  auth: AuthHook;
  rateLimit?: ConfigReloadRateLimitHook;

  logger?: SignalLogger;
  telemetry?: TelemetryEmitter;
}

export function createConfigReloadEndpoint<T = unknown>(
  options: ConfigReloadEndpointOptions<T>,
): (
  payload: ConfigReloadRequest,
  req: unknown,
) => Promise<(ConfigReloadResponse | ConfigReloadErrorResponse) & { statusCode?: number }> {
  const { loader, validator, onReload, auth, rateLimit, logger, telemetry } = options;

  return async (payload: ConfigReloadRequest, req: unknown) => {
    const rawCorr = payload?.correlation_id;
    let correlationId: string;
    if (rawCorr === undefined || rawCorr === null) {
      correlationId = generateCorrelationId();
    } else if (
      typeof rawCorr !== "string" ||
      hasControlChars(rawCorr) ||
      rawCorr.trim().length === 0 ||
      rawCorr.trim().length > MAX_CORRELATION_ID_LENGTH
    ) {
      return {
        status: "error",
        error: "invalid_request",
        message: "correlation_id must be a non-empty printable string (max 128 chars)",
        statusCode: 400,
      };
    } else {
      correlationId = rawCorr.trim();
    }

    const authResult: AuthResult = await auth(req);
    if (!authResult.authenticated) {
      if (logger) {
        logger.warn("Config reload endpoint: authentication failed", {
          correlation_id: correlationId,
          reason: authResult.reason
            ? sanitizeLogField(authResult.reason, MAX_REASON_LENGTH)
            : undefined,
        });
      }
      if (telemetry) {
        telemetry.emit("fulmen.config.http_endpoint.auth_failed", {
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

    if (rateLimit) {
      const rateLimitResult = await rateLimit(identity);
      if (!rateLimitResult.allowed) {
        if (logger) {
          logger.warn("Config reload endpoint: rate limit exceeded", {
            correlation_id: correlationId,
            identity,
          });
        }
        if (telemetry) {
          telemetry.emit("fulmen.config.http_endpoint.rate_limited", {
            correlation_id: correlationId,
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

    if (telemetry) {
      telemetry.emit("fulmen.config.http_endpoint.reload_requested", {
        correlation_id: correlationId,
      });
    }

    try {
      const config = await loader();

      if (validator) {
        const validation = await validator(config);
        if (!validation.valid) {
          if (logger) {
            logger.warn("Config reload endpoint: validation failed", {
              correlation_id: correlationId,
              error_count: validation.errors?.length ?? 0,
            });
          }
          if (telemetry) {
            telemetry.emit("fulmen.config.http_endpoint.reload_rejected", {
              correlation_id: correlationId,
              reason: "validation_failed",
            });
          }
          return {
            status: "error",
            error: "validation_failed",
            message: "Configuration validation failed",
            validation_errors: validation.errors,
            statusCode: 422,
          };
        }
      }

      if (onReload) {
        await onReload(config);
      }

      if (telemetry) {
        telemetry.emit("fulmen.config.http_endpoint.reload_accepted", {
          correlation_id: correlationId,
        });
      }
      if (logger) {
        logger.info("Config reload endpoint: reload accepted", {
          correlation_id: correlationId,
          reason:
            typeof payload?.reason === "string"
              ? sanitizeLogField(payload.reason, MAX_REASON_LENGTH)
              : undefined,
        });
      }

      return {
        status: "reloaded",
        correlation_id: correlationId,
        message: "Configuration reloaded",
        statusCode: 200,
      };
    } catch (error) {
      if (logger) {
        const rawMsg = error instanceof Error ? error.message : String(error);
        logger.warn("Config reload endpoint: reload failed", {
          correlation_id: correlationId,
          error: sanitizeLogField(rawMsg, MAX_REASON_LENGTH),
        });
      }
      if (telemetry) {
        telemetry.emit("fulmen.config.http_endpoint.reload_error", {
          correlation_id: correlationId,
          error_type: error instanceof Error ? error.constructor.name : "unknown",
        });
      }
      return {
        status: "error",
        error: "reload_failed",
        message: "Configuration reload failed",
        statusCode: 500,
      };
    }
  };
}

function generateCorrelationId(): string {
  return `cfg-${Date.now()}-${randomBytes(4).toString("hex")}`;
}
