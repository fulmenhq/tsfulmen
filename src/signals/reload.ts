/**
 * Configuration Reload Helpers
 *
 * Implements restart-based config reload pattern with mandatory schema validation.
 * Per Crucible standard: validate before restart, reject invalid configs without disruption.
 */

import type { SignalLogger, TelemetryEmitter } from "./types.js";

/**
 * Configuration validator function type.
 */
export type ConfigValidator<T = unknown> = (
  config: T,
) => Promise<ConfigValidationResult> | ConfigValidationResult;

/**
 * Configuration validation result.
 */
export interface ConfigValidationResult {
  valid: boolean;
  errors?: Array<{
    path: string;
    message: string;
  }>;
}

/**
 * Configuration loader function type.
 */
export type ConfigLoader<T = unknown> = () => Promise<T> | T;

/**
 * Config reload options.
 */
export interface ConfigReloadOptions<T = unknown> {
  loader: ConfigLoader<T>;
  validator: ConfigValidator<T>;
  onValidated?: (config: T) => void | Promise<void>;
  exitCode?: number;
  logger?: SignalLogger;
  telemetry?: TelemetryEmitter;
  testMode?: boolean;
}

/**
 * Config reload result (for testing).
 */
export interface ConfigReloadResult {
  reloaded: boolean;
  validationErrors?: Array<{ path: string; message: string }>;
  error?: Error;
}

/**
 * Create a config reload handler with schema validation.
 *
 * Intended for registration with `SignalManager.onReload(...)` (SIGHUP).
 */
export function createConfigReloadHandler<T = unknown>(
  options: ConfigReloadOptions<T>,
): () => Promise<void> {
  const {
    loader,
    validator,
    onValidated,
    exitCode = 129,
    logger,
    telemetry,
    testMode = false,
  } = options;

  return async () => {
    if (logger) {
      logger.info("Config reload requested (SIGHUP)");
    }

    if (telemetry) {
      telemetry.emit("fulmen.signal.config_reload_requested", {
        signal: "SIGHUP",
      });
    }

    try {
      const newConfig = await loader();
      const result = await validator(newConfig);

      if (!result.valid) {
        if (logger) {
          logger.warn("Config validation failed - continuing with current config", {
            error_count: result.errors?.length ?? 0,
            errors: result.errors,
          });
        }
        if (telemetry) {
          telemetry.emit("fulmen.signal.config_reload_rejected", {
            signal: "SIGHUP",
            reason: "validation_failed",
            error_count: String(result.errors?.length ?? 0),
          });
        }
        return;
      }

      if (logger) {
        logger.info("Config validation succeeded - exiting for restart");
      }
      if (telemetry) {
        telemetry.emit("fulmen.signal.config_reload_accepted", {
          signal: "SIGHUP",
        });
      }

      if (onValidated) {
        await onValidated(newConfig);
      }

      if (!testMode) {
        process.exit(exitCode);
      }
    } catch (error) {
      if (logger) {
        logger.warn("Config reload failed with error - continuing with current config", {
          error: error instanceof Error ? error.message : String(error),
        });
      }
      if (telemetry) {
        telemetry.emit("fulmen.signal.config_reload_error", {
          signal: "SIGHUP",
          error_type: error instanceof Error ? error.constructor.name : "unknown",
        });
      }
    }
  };
}

/**
 * Three-strikes failure tracker for consecutive config reload failures.
 */
export class ConfigReloadTracker {
  private failures = 0;
  private lastFailureTime: number | null = null;
  private readonly maxFailures: number;
  private readonly logger?: SignalLogger;
  private readonly telemetry?: TelemetryEmitter;

  constructor(options: {
    maxFailures?: number;
    logger?: SignalLogger;
    telemetry?: TelemetryEmitter;
  }) {
    this.maxFailures = options.maxFailures ?? 3;
    this.logger = options.logger;
    this.telemetry = options.telemetry;
  }

  recordFailure(): boolean {
    this.failures++;
    this.lastFailureTime = Date.now();

    if (this.failures >= this.maxFailures) {
      if (this.logger) {
        this.logger.warn(
          `${this.failures} consecutive config reload failures - check config source`,
          {
            failure_count: this.failures,
            threshold: this.maxFailures,
          },
        );
      }
      if (this.telemetry) {
        this.telemetry.emit("fulmen.signal.config_reload_threshold_exceeded", {
          failure_count: String(this.failures),
          threshold: String(this.maxFailures),
        });
      }
      return true;
    }

    return false;
  }

  recordSuccess(): void {
    this.failures = 0;
    this.lastFailureTime = null;
  }

  getFailureCount(): number {
    return this.failures;
  }

  getLastFailureTime(): number | null {
    return this.lastFailureTime;
  }
}
