/**
 * TSFulmen Signals Module (`@fulmenhq/tsfulmen/signals`)
 *
 * Delegates signal catalogs, exit-code catalogs, the pure policy reducer, and
 * runtime `SignalManager` to `@3leaps/sysprims`, and provides Fulmen default
 * policy helpers plus HTTP/config-reload adapters on top.
 *
 * Loading is lazy: importing `@fulmenhq/tsfulmen` or any subpath other than
 * `./signals` does not load the native sysprims addon.
 */

export type {
  CatalogDoubleTapDefaults,
  CatalogErrorCode,
  CatalogExitCode,
  CatalogExitInterpretation,
  CatalogExitProfile,
  CatalogMappedCode,
  CatalogObservedKind,
  CatalogPlatform,
  CatalogPlatformSupport,
  CatalogProfileComparison,
  CatalogShellCodes,
  CatalogShellPresentation,
  CatalogSignal,
  CatalogSignalNumbers,
  CatalogSource,
  CatalogWindowsMapping,
  SignalManagerDiagnostic,
  SignalManagerDoubleTap,
  SignalManagerEffect,
  SignalManagerEvent,
  SignalManagerForceExitReason,
  SignalManagerGraceMs,
  SignalManagerPhase,
  SignalManagerPolicy,
  SignalManagerReadiness,
  SignalManagerResolvedPolicy,
  SignalManagerState,
  SignalManagerStepResult,
} from "@3leaps/sysprims";
// Direct re-exports from @3leaps/sysprims (manager, reducer, catalogs, errors, constants)
export {
  CatalogError,
  catalogSource,
  compareProfileCode,
  type DiagnosticSink,
  type ExitAdapter,
  exitCodeInfo,
  interpretObservedExit,
  listCatalogSignals,
  mapBsdToFulmen,
  mapFulmenToBsd,
  type ReloadHook,
  resolveSignal,
  resolveSignalName,
  resolveSignalNumber,
  type ShutdownHook,
  SIGALRM,
  SIGHUP,
  SIGINT,
  SIGKILL,
  SIGPIPE,
  SIGQUIT,
  SIGTERM,
  SIGUSR1,
  SIGUSR2,
  type SignalHandler,
  SignalManager,
  SignalManagerError,
  SignalManagerReducer,
  SysprimsError,
  SysprimsErrorCode,
  shellPresentation,
  shellSignalExitCode,
  signalManagerDoubleTapDefaults,
} from "@3leaps/sysprims";

// Fulmen HTTP config reload endpoint adapter
export {
  type ConfigReloadEndpointOptions,
  type ConfigReloadErrorResponse,
  type ConfigReloadRateLimitHook,
  type ConfigReloadRequest,
  type ConfigReloadResponse,
  createConfigReloadEndpoint,
} from "./config-reload-endpoint.js";

// Fulmen HTTP control discovery endpoint adapter
export {
  type ControlDiscoveryEndpointOptions,
  type ControlDiscoveryErrorResponse,
  type ControlDiscoveryResponse,
  type ControlEndpointDescriptor,
  createControlDiscoveryEndpoint,
} from "./control-discovery-endpoint.js";

// Fulmen default-policy helpers and guarded signal-glob helper
export {
  FULMEN_DEFAULT_INT_GRACE_MS,
  FULMEN_DEFAULT_TERM_GRACE_MS,
  fulmenDefaultManager,
  fulmenDefaultPolicy,
  MAX_SIGNAL_GLOB_PATTERN,
  matchSignalNames,
} from "./defaults.js";

// Fulmen HTTP admin signal endpoint adapter
export {
  AdminSignalEndpoint,
  type AuthHook,
  type AuthResult,
  createBearerTokenAuth,
  createSignalEndpoint,
  createSimpleRateLimiter,
  type RateLimitHook,
  type RateLimitResult,
  type SignalEndpointHandler,
  type SignalEndpointOptions,
  type SignalErrorResponse,
  type SignalRequest,
  type SignalResponse,
} from "./http-helper.js";

// Fulmen config reload helpers
export {
  type ConfigLoader,
  type ConfigReloadOptions,
  type ConfigReloadResult,
  ConfigReloadTracker,
  type ConfigValidationResult,
  type ConfigValidator,
  createConfigReloadHandler,
} from "./reload.js";

// Fulmen adapter types
export type {
  FallbackLogger,
  SignalDispatcher,
  SignalDispatchMetadata,
  SignalLogger,
  TelemetryEmitter,
} from "./types.js";
