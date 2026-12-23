/**
 * Shared Fulmen signal adapter types.
 */

/**
 * Logger interface for signal adapters and HTTP control endpoints.
 */
export interface SignalLogger {
  info(message: string, context?: Record<string, unknown>): void;
  warn(message: string, context?: Record<string, unknown>): void;
}

/**
 * Backward-compatible alias for `SignalLogger`.
 */
export type FallbackLogger = SignalLogger;

/**
 * Telemetry emitter interface for signal adapters and HTTP control endpoints.
 */
export interface TelemetryEmitter {
  emit(event: string, tags?: Record<string, string>): void;
}

/**
 * Metadata delivered to an `AdminSignalEndpoint` / `createSignalEndpoint`
 * dispatcher callback after authentication, validation, and rate limiting.
 */
export interface SignalDispatchMetadata {
  /** Canonical POSIX-style signal name (e.g., `"SIGHUP"`, `"SIGTERM"`). */
  signal: string;
  /** Canonical sysprims catalog signal ID (e.g., `"hup"`, `"term"`). */
  signalId: string;
  /** Validated or generated correlation ID for audit correlation. */
  correlationId: string;
  /** Authenticated caller identity string. */
  identity: string;
  /** Optional sanitized operator reason. */
  reason?: string;
}

/**
 * Application-supplied dispatcher callback invoked by `AdminSignalEndpoint`
 * and `createSignalEndpoint` when an administrative signal request is accepted.
 */
export type SignalDispatcher = (
  signalId: string,
  meta: SignalDispatchMetadata,
) => Promise<void> | void;
