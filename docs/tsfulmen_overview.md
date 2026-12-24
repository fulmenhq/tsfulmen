---
title: "TSFulmen Overview"
description: "Architecture overview and module catalog for the TypeScript Fulmen helper library"
author: "infoarch"
date: "2025-10-11"
status: "draft"
tags: ["architecture", "overview", "typescript", "modules"]
---

# TypeScript Fulmen Overview

## Purpose & Scope

TSFulmen is the TypeScript/Node.js foundation library within the FulmenHQ ecosystem, providing ergonomic access to Crucible SSOT assets and core utilities for building enterprise-grade applications. It delivers cross-platform configuration management, schema validation, structured logging, and pattern catalogs with full type safety and modern ESM/CJS dual exports.

**Supported Environments:**

- Node.js 22.12+ (engine floor)
- Bun 1.0+
- TypeScript 5.0+
- Platforms: Linux, macOS, Windows

**Package**: `@fulmenhq/tsfulmen`  
**Repository**: https://github.com/fulmenhq/tsfulmen  
**License**: MIT

## Module Catalog

| Module                 | Tier      | Status         | Summary                                                                                                                             | Spec Link                                                                             |
| ---------------------- | --------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **app-identity**       | Core      | ✅ Implemented | Application identity loading from `.fulmen/app.yaml` with schema validation and caching                                             | [app-identity](crucible-ts/standards/library/modules/app-identity.md)                 |
| **config-path-api**    | Core      | ✅ Implemented | Platform-aware config/data/cache directory discovery with XDG support                                                               | [config-path-api](crucible-ts/standards/library/modules/config-path-api.md)           |
| **crucible-shim**      | Core      | ✅ Implemented | Typed access to Crucible assets (schemas, docs, config)                                                                             | [crucible-shim](crucible-ts/standards/library/modules/crucible-shim.md)               |
| **docscribe**          | Core      | 🚧 In Progress | Source-agnostic doc processing (frontmatter, headers, format detection, splitting)                                                  | [docscribe](crucible-ts/standards/library/modules/docscribe.md)                       |
| **error-handling**     | Core      | ✅ Implemented | Schema-backed structured error handling with severity levels and correlation                                                        | [error-handling](crucible-ts/standards/library/modules/error-handling-propagation.md) |
| **schema-validation**  | Core      | ✅ Implemented | JSON Schema validation utilities using AJV and goneat integration                                                                   | [schema-validation](crucible-ts/standards/library/modules/schema-validation.md)       |
| **assets**             | Core      | ✅ Implemented | Compile-safe SSOT asset resolution (filesystem + embedded backends) for `bun --compile` single-file binaries; `TSFULMEN_ASSET_MODE` | [compile-safe-assets](development/compile-safe-assets.md)                             |
| **telemetry-metrics**  | Core      | ✅ Implemented | Counter/gauge/histogram metrics with OTLP-compatible export and taxonomy enforcement                                                | [telemetry-metrics](crucible-ts/standards/library/modules/telemetry-metrics.md)       |
| **three-layer-config** | Core      | 🚧 Planned     | Layered configuration loading (defaults → user → runtime)                                                                           | [three-layer-config](crucible-ts/standards/library/modules/three-layer-config.md)     |
| **foundry**            | Core      | ✅ Implemented | Pattern catalogs (regex/glob), HTTP statuses, MIME types, country codes, exit codes                                                 | [foundry](crucible-ts/standards/library/foundry/README.md)                            |
| **signal-handling**    | Core      | ✅ Implemented | Cross-platform signal handling with graceful shutdown, config reload, Windows fallback                                              | [signal-handling](crucible-ts/standards/library/modules/signal-handling.md)           |
| **logging**            | Core      | ✅ Implemented | Progressive logging interface with Pino (SIMPLE/STRUCTURED/ENTERPRISE/CUSTOM profiles)                                              | [logging](crucible-ts/standards/observability/logging.md)                             |
| **pathfinder**         | Core      | ✅ Implemented | Filesystem traversal with checksums, ignore files, and observability                                                                | [pathfinder](crucible-ts/standards/library/extensions/pathfinder.md)                  |
| **ssot-sync**          | Core      | 🚧 Planned     | Programmatic SSOT synchronization API wrapping goneat                                                                               | [ssot-sync](crucible-ts/standards/library/modules/ssot-sync.md)                       |
| **ascii-helpers**      | Extension | 📋 Future      | Terminal formatting and box drawing characters                                                                                      | [ascii-helpers](crucible-ts/standards/library/extensions/ascii-helpers.md)            |

**Legend:**

- ✅ Implemented
- 🚧 Planned
- 📋 Future

## Error Handling & Propagation

TSFulmen implements the Crucible Error Handling & Propagation standard (ADR-0006) with schema-backed structured errors.

### FulmenError Data Model

```typescript
import { FulmenError } from "@fulmenhq/tsfulmen/errors";

// Wrap existing errors
try {
  throw new Error("Config file not found");
} catch (err) {
  const fulmenError = FulmenError.fromError(err, {
    code: "CONFIG_NOT_FOUND",
    severity: "high",
    context: { file: "/path/to/config.json" },
  });
  throw fulmenError;
}
```

### Key Features

- **Severity Levels**: `info` (0), `low` (1), `medium` (2), `high` (3), `critical` (4)
- **Correlation IDs**: UUID v4 for distributed tracing
- **Context Preservation**: Rich error context with stack traces
- **Schema Validation**: All errors validate against `error-response.schema.json`
- **Immutability**: Readonly error data for safe propagation

### Error Wrapping Patterns

```typescript
// Wrap with additional context
const wrapped = FulmenError.wrap(originalError, {
  code: "VALIDATION_FAILED",
  severity: "medium",
  context: { schema_id: "metrics-event" },
});

// Create from scratch
const error = new FulmenError({
  code: "OPERATION_FAILED",
  message: "Operation timed out",
  severity: "high",
  exit_code: 1,
});
```

See [Error Handling Standard](crucible-ts/standards/library/modules/error-handling-propagation.md) for complete API reference.

## Signal Handling & Graceful Shutdown

TSFulmen delegates signal catalogs, the pure policy reducer, and runtime `SignalManager` to
`@3leaps/sysprims` under `@fulmenhq/tsfulmen/signals`, with Fulmen default-policy helpers and
HTTP control-plane adapters layered on top.

### Signal Manager

```typescript
import { fulmenDefaultManager } from "@fulmenhq/tsfulmen/signals";

// Create signal manager with Fulmen defaults (int/term + Unix hup, double-tap, 5s/30s grace)
const manager = fulmenDefaultManager();

// Register graceful shutdown hook (SIGTERM, SIGINT)
manager.onShutdown(async (signalId) => {
  await db.close();
  await server.close();
  console.log(`Graceful shutdown complete (${signalId})`);
});

// Register config reload hook (SIGHUP)
manager.onReload(async () => {
  const newConfig = await loadConfig();
  await applyConfig(newConfig);
  console.log("Config reloaded successfully");
});

manager.start();
await manager.wait();
manager.close();
```

### HTTP Admin Signal Endpoint

Applications that expose an administrative signal endpoint (for example on Windows or behind a
control plane) wire `AdminSignalEndpoint` / `createSignalEndpoint` with an explicit `dispatch`
callback:

```typescript
import {
  AdminSignalEndpoint,
  createBearerTokenAuth,
  createSimpleRateLimiter,
} from "@fulmenhq/tsfulmen/signals";

const endpoint = new AdminSignalEndpoint({
  auth: createBearerTokenAuth(process.env.ADMIN_TOKEN ?? ""),
  rateLimit: createSimpleRateLimiter(10), // 10 req/min
  allowedSignals: ["SIGHUP", "SIGTERM"],
  dispatch: async (signalId, meta) => {
    if (signalId === "hup") {
      await reloadConfig(meta.correlationId);
    } else if (signalId === "term") {
      await beginGracefulShutdown(meta.correlationId);
    }
  },
});

// Wire to Express/Fastify
app.post("/admin/signal", async (req, res) => {
  const result = await endpoint.handle(req.body, req);
  res.status(result.statusCode ?? 400).json(result);
});
```

### Double-Tap Exit

Ctrl+C (SIGINT) implements double-tap logic with 2-second debounce:

- First tap: Initiates graceful shutdown
- Second tap (within 2s): Forces immediate exit with code 130

See [Signal Handling Standard](crucible-ts/standards/library/modules/signal-handling.md) for complete API reference.

## Telemetry & Metrics Export

TSFulmen implements the Telemetry & Metrics standard with support for counters, gauges, and histograms.

### Metrics Registry

```typescript
import { metrics } from "@fulmenhq/tsfulmen/telemetry";

// Counter: monotonic incrementing values
metrics.counter("schema_validations").inc();
metrics.counter("config_load_errors").inc(2);

// Gauge: arbitrary values (can go up or down)
metrics.gauge("foundry_lookup_count").set(42);

// Histogram: distribution of values with automatic bucketing
metrics.histogram("config_load_ms").observe(125.5);

// Export all metrics
const events = await metrics.export();
console.log(JSON.stringify(events, null, 2));

// Flush: export and clear
await metrics.flush({
  emit: (events) => logger.info({ metrics: events }),
});
```

### ADR-0007 Default Buckets

Metrics ending with `_ms` automatically apply ADR-0007 histogram buckets:
`[1, 5, 10, 50, 100, 500, 1000, 5000, 10000]` milliseconds

### Taxonomy-Backed Metrics

All metric names are validated against `config/crucible-ts/taxonomy/metrics.yaml`:

- `schema_validations`, `schema_validation_errors`
- `config_load_ms`, `config_load_errors`
- `pathfinder_find_ms`, `pathfinder_validation_errors`, `pathfinder_security_warnings`
- `foundry_lookup_count`
- `logging_emit_count`, `logging_emit_latency_ms`
- `goneat_command_duration_ms`

### OTLP-Compatible Export

Histograms use cumulative bucket counts compatible with OpenTelemetry Protocol (OTLP):

```json
{
  "timestamp": "2025-10-24T16:00:00.000Z",
  "name": "config_load_ms",
  "value": {
    "count": 10,
    "sum": 523.5,
    "buckets": [
      { "le": 10, "count": 3 },
      { "le": 50, "count": 7 },
      { "le": 100, "count": 9 }
    ]
  },
  "unit": "ms"
}
```

See [Telemetry Standard](crucible-ts/standards/library/modules/telemetry-metrics.md) for complete API reference.

## Observability & Logging Integration

### Progressive Logging Profiles

TSFulmen implements the Crucible progressive logging standard with four profiles:

| Profile        | Use Case              | Features                                                                    |
| -------------- | --------------------- | --------------------------------------------------------------------------- |
| **SIMPLE**     | CLI tools, scripts    | Console output, basic severity levels, zero config                          |
| **STRUCTURED** | API services, jobs    | JSON output, correlation IDs, file sinks                                    |
| **ENTERPRISE** | Production workhorses | Full envelope (20+ fields), middleware pipeline, throttling, multiple sinks |
| **CUSTOM**     | Specialized needs     | Full control via custom configuration                                       |

### Default Configuration

- **Profile**: SIMPLE (for CLI tools)
- **Policy Search Order**: `.goneat/logging-policy.yaml` → `/etc/fulmen/logging-policy.yaml` → `/org/logging-policy.yaml`
- **Built-in Middleware**: `redact-secrets`, `redact-pii`, `correlation`, `throttle`
- **Sink Types**: `console` (stderr), `file`, `rolling-file`, `external` (HTTP endpoint)

### Policy Enforcement

Organizations can enforce logging standards via YAML policy files:

```yaml
allowedProfiles: [STRUCTURED, ENTERPRISE]
requiredProfiles:
  workhorse: [ENTERPRISE]
environmentRules:
  production: [ENTERPRISE]
```

See [`schemas/crucible-ts/observability/logging/v1.0.0/logging-policy.schema.json`](../schemas/crucible-ts/observability/logging/v1.0.0/logging-policy.schema.json) for full policy schema.

## Dependency Map

| Artifact                 | Description                  | Source                                                                              |
| ------------------------ | ---------------------------- | ----------------------------------------------------------------------------------- |
| **Crucible schemas**     | JSON schemas for validation  | Synced via `goneat ssot sync` from [crucible](https://github.com/fulmenhq/crucible) |
| **Crucible docs**        | Standards, guides, SOPs      | Synced via `goneat ssot sync` from [crucible](https://github.com/fulmenhq/crucible) |
| **Crucible config**      | Default configurations       | Synced via `goneat ssot sync` from [crucible](https://github.com/fulmenhq/crucible) |
| **Published package**    | `@fulmenhq/tsfulmen`         | npm (pending first release)                                                         |
| **Goneat CLI**           | Schema validation, SSOT sync | Installed via `sfetch` in `make bootstrap`                                          |
| **Runtime dependencies** | Zero (dev dependencies only) | -                                                                                   |

### Development Dependencies

- **Build**: `tsup` (bundler), `typescript` (compiler)
- **Testing**: `vitest` (test runner), `@vitest/coverage-v8` (coverage)
- **Quality**: `@biomejs/biome` (linter/formatter)
- **Validation**: `ajv` (JSON Schema), `ajv-formats` (format validators)
- **Logging**: `pino` (structured logging), `pino-pretty` (dev formatting)
- **Utilities**: `yaml` (YAML parsing), `deepmerge-ts` (config merging)

## Architecture Highlights

### Type Safety First

- TypeScript strict mode enabled
- Discriminated unions for profile-specific configurations
- Generic type support for extensibility
- Comprehensive JSDoc documentation

### Zero Runtime Dependencies

- All runtime dependencies are peer dependencies
- Minimal bundle size for production deployments
- Tree-shakeable ESM exports

### Cross-Platform Support

- XDG Base Directory specification (Linux)
- Apple guidelines (macOS)
- Windows special folders (APPDATA, LOCALAPPDATA)
- Consistent API across all platforms

### Developer Experience

- IntelliSense support with auto-completion
- Compile-time validation
- Builder pattern for complex configurations
- Clear error messages with suggestions

## Roadmap & Known Gaps

### v0.4.2 (Current Release)

- [x] Offline file-backed JSON Schema validation for application-maintained schema
      trees, with local `$ref` resolution and catalog containment.
- [x] Compile-safe SSOT asset embedding — schemas, metaschemas, foundry catalogs, and
      taxonomy resolve via the `AssetResolver` (filesystem or embedded), so the full SDK
      (incl. standalone `serve`, schema discovery, config validation) runs inside a
      `bun build --compile` single-file binary. See [Compile-safe assets](development/compile-safe-assets.md).
- [x] Core modules shipped across v0.1–v0.4: error handling, telemetry/metrics (OTLP),
      progressive logging, three-layer config, schema validation (AJV 2020-12), foundry,
      crucible SSOT access, fulhash, fulpack, pathfinder, and the v0.3.x compile-safety
      ergonomics.

### Known Limitations

- Limited to Node.js / Bun environments (no browser build).
- `serve` binds `127.0.0.1` (loopback) by default; public binding is opt-in and
  unauthenticated — front it with auth / rate-limiting (see the compile-safe-assets guide).
- Cross-language parity with gofulmen / pyfulmen is ongoing.

## Cross-Language Coordination

TSFulmen maintains API parity with sibling libraries:

- **gofulmen** - Reference implementation (Go)
- **pyfulmen** - Python implementation
- **Future**: rsfulmen (Rust), csfulmen (C#)

Weekly coordination ensures:

- Consistent module interfaces
- Shared test fixtures
- Aligned policy formats
- Common documentation patterns

## Getting Started

```bash
# Install
bun add @fulmenhq/tsfulmen  # (pending first release)

# Basic usage
import { VERSION } from '@fulmenhq/tsfulmen';
console.log(`TSFulmen ${VERSION}`);

# Error handling
import { FulmenError } from '@fulmenhq/tsfulmen/errors';
const error = FulmenError.fromError(new Error('Failed'), {
  code: 'OPERATION_FAILED',
  severity: 'high'
});

# Metrics collection
import { metrics } from '@fulmenhq/tsfulmen/telemetry';
metrics.counter('operations').inc();
metrics.histogram('operation_duration_ms').observe(125);

# Progressive logging
import { Logger, LoggingProfile } from '@fulmenhq/tsfulmen/logging';
const logger = new Logger({
  service: 'myapp',
  profile: LoggingProfile.SIMPLE
});
logger.info('Hello from TSFulmen!');
```

See [README.md](../README.md) for complete installation and usage instructions.

### Example Script

Run the complete error + telemetry demo:

```bash
bunx tsx examples/error-telemetry-demo.ts
```

This demonstrates:

- Error wrapping with FulmenError
- Metrics collection across operations
- Integration with config loading and schema validation
- OTLP-compatible metrics export

## Contributing

See [CONTRIBUTING.md](../CONTRIBUTING.md) for development guidelines, testing requirements, and contribution process.

## Support

- **Issues**: https://github.com/fulmenhq/tsfulmen/issues
- **Discussions**: https://github.com/fulmenhq/tsfulmen/discussions
- **Mattermost**: `#agents-tsfulmen` (provisioning in progress)
- **Maintainer**: @3leapsdave

---

- **Last Updated**: September 8, 2026
- **Version**: 0.4.2 (current)

**Status**: Validate JSON or YAML against schema files already on disk, with offline
local `$ref` resolution and catalog containment.
