# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

<!-- RETENTION POLICY: This file maintains the last 10 releases in reverse chronological order.
     Older releases are archived in docs/releases/v{version}.md -->

## [Unreleased]

_No unreleased changes._

---

## [0.5.0] - 2026-12-23

> **Minor — `@3leaps/sysprims` signal delegation, dependency refresh, and pathfinder boundary
> fix.** Delegates `@fulmenhq/tsfulmen/signals` (`SignalManager`, pure reducer, signal and
> exit-code catalogs) to `@3leaps/sysprims` (`^0.7.3`) while keeping the package root,
> `./foundry`, and all other subpaths lazy and native-free on import. Refreshes dependencies
> and security overrides (Vite `7.3.8`, Fastify `5.12.10`, Vitest `4.1.12`, tsup `9.0.0`,
> Biome `2.5.15`, `goneat` `v0.6.12`), raises `engines.node` to `>=22.23.4`, and fixes
> sibling-prefix boundary checks in `pathfinder`.

### Breaking Changes

- **Signal exports removed from `./foundry`** — import signal APIs from
  `@fulmenhq/tsfulmen/signals`. `./foundry` keeps pure-TS exit-code tables.
- **`tsfulmen-signals` CLI binary removed** — use the `sysprims` CLI directly.
- **`SignalManager` delegated to `@3leaps/sysprims`** — `register`, `trigger`, priorities,
  and per-handler timeouts are removed; call `start()` to attach listeners (one active manager
  per process). Bare `new SignalManager()` uses sysprims opt-in defaults (no grace, no
  double-tap, no exit adapter); `fulmenDefaultManager()` installs `process.exit`, 5s/30s grace
  deadlines (cutting off longer shutdown hooks), catalog `SIGINT` double-tap, and Unix `hup`
  subscription (no-op unless `onReload` is registered).
- **`createSignalEndpoint` / `AdminSignalEndpoint` takes `dispatch` instead of `manager`** —
  default `allowedSignals` narrowed to `hup`/`term`/`int`/`quit`/`usr1`/`usr2` and validated
  eagerly at construction; dispatch failures are logged asynchronously after `202` is returned.
- **`createSimpleRateLimiter` validation and bounded eviction** — throws `RangeError` on
  non-positive/non-integer limits and evicts expired/oldest identities past `maxEntries`
  (default `10_000`).
- **Intel macOS (`darwin-x64`)** — no native `@3leaps/sysprims` package; `./signals` and
  `tsfulmen-prometheus serve` throw typed `SysprimsError` at use while all other subpaths work.
- **Node.js engine floor** raised to `>=22.23.4`.

### Added

- **Sysprims signal delegation** — `@fulmenhq/tsfulmen/signals` re-exports `SignalManager`,
  `SignalManagerReducer`, `signalManagerDoubleTapDefaults`, catalog lookups, signal constants,
  and typed errors from `@3leaps/sysprims@^0.7.3`.
- **Fulmen default-policy helpers** — `fulmenDefaultPolicy()`, `fulmenDefaultManager()`,
  `FULMEN_DEFAULT_INT_GRACE_MS` (`5000`), `FULMEN_DEFAULT_TERM_GRACE_MS` (`30000`), and
  `MAX_SIGNAL_GLOB_PATTERN` (`64`)-guarded `matchSignalNames()`.
- **`AdminSignalEndpoint`** — class wrapper mirroring `rsfulmen` / `gofulmen` with explicit
  `dispatch` callback, constant-time bearer auth, and bounded rate limiting.

### Security

- **Pathfinder sibling-prefix boundary fix** — `findRepositoryRoot` uses component-aware
  containment checks for home, explicit boundary, and constraint root.
- **HTTP endpoint hardening** — `createBearerTokenAuth` uses `crypto.timingSafeEqual` and
  rejects non-string headers; signal, config-reload, and control-discovery endpoints reject
  control characters in `correlation_id` and sanitize logged fields.
- **Transitive security overrides** — updates `vite` (`7.3.8`), `fast-uri` (`3.1.9`),
  `picomatch` (`^4.0.7`), `brace-expansion` (`5.1.4`), `cross-spawn` (`7.1.0`), `esbuild`
  (`0.28.2`), `glob` (`13.0.7`), `minimatch` (`9.0.7`), `rollup` (`4.64.6`), `semver`
  (`7.8.6`), and `source-map-js` (`1.2.2`).

### Fixed

- **`tsfulmen-prometheus serve` signal termination** — exits promptly on `SIGINT`, `SIGTERM`
  (exit `0`), and `SIGHUP`.

### Changed

- **Dependencies and toolchain refresh** — adds `@3leaps/sysprims@^0.7.3`, updates `fastify`
  `5.12.10`, `vitest` `4.1.12`, `tsup` `9.0.0`, `@biomejs/biome` `2.5.15`, `commander`
  `15.1.0`, `hash-wasm` `4.13.0`, `pino` `10.4.0`, `tar-stream` `3.3.0`, `yaml` `2.9.1`, and
  pins `goneat` `v0.6.12`.

---

## [0.4.2] - 2026-09-08

> **Patch — validate JSON or YAML against schema files already on disk.** Downstream
> tools can check instances against a local schema tree and resolve `$ref` values from
> that tree without network fetches or embedding those schemas in tsfulmen. Compatible
> dependencies are refreshed, goneat 0.6.0 is aligned for local and CI tooling, and ZIP
> extraction waits until every file write finishes. The Node engine floor remains
> `>=22.12.0`.

### Added

- **Offline file-backed schema validation** — `@fulmenhq/tsfulmen/schema` now exports
  `validateInstance`, `validateInstanceWithSchemaFile`, `validateInstanceFile`, and
  `validateInstanceBytes`, plus `FileSchemaOptions` for explicit reference directories
  and ID/path resolution policy. JSON and YAML schemas and instances are supported.
- **Local schema catalogs** — the schema-file APIs resolve application `$ref` values
  without network access. Relative references are anchored to the referring schema
  file, while standard dialect metaschemas are loaded from bundled assets. In-memory
  `validateInstance` does not look up relative references from the current directory.

### Security

- **Catalog boundary enforcement** — schema paths are canonicalized and contained
  within the root schema directory or explicit reference directories. Symlinks,
  duplicate `$id` values, ambiguous path suffixes, unsupported URI schemes, and
  escaping references fail schema compilation.
- **Compatible transitive floors** — package overrides now keep `fast-uri`, `fflate`,
  `glob`, `nanoid`, `postcss`, `rollup`, and `vite` on patched versions.

### Changed

- **Runtime and toolchain refresh** — updates compatible direct dependencies and
  development tools, including `@3leaps/string-metrics-wasm`, `picomatch`,
  `tar-stream`, `unzipper`, Biome, Bun/Node types, Vitest, Prettier, and tsx.
- **goneat v0.6.0** — aligns local versioning and quality tooling with CI and release
  workflows.

### Fixed

- **ZIP extraction completion** — waits for every output stream to finish before
  reporting extraction results, and records write errors or premature stream closure
  instead of returning an incomplete success.

---

## [0.4.1] - 2026-06-26

> **Patch — asset-resolver security hardening + CI tooling.** Hardens the public
> `./assets` surface (secrev follow-ups) and fixes the goneat format gate so Markdown
> drift is actually caught. No API removals; behavior change is limited to rejecting
> inputs that were never valid assets. Engine floor unchanged (`>=22.12.0`).

### Security

- **`AssetResolver` namespace tightened to the shipped subtree** — logical paths/patterns
  must resolve under `<namespace>/crucible-ts/` (the only subtree the package ships), not
  just a `schemas`/`config`/`docs` top segment. Consumer `baseDir` overrides
  (`enforceNamespace: false`) are unaffected.
- **`FsAssetResolver` rejects symlink escapes** — `read`/`has` now resolve symlinks
  (`realpath`) and verify the target stays within `baseDir`, so a symlink in the asset
  tree cannot read outside the asset root.

### Changed

- **CI/tooling:** `.goneat/assess.yaml` gained a `format:` block so the format gate
  (pre-commit/pre-push hooks + `goneat assess`) actually scopes Markdown/JSON/YAML;
  `.goneatignore` expanded to exclude the Crucible-synced SSOT trees, generated modules,
  and fixtures; and `make fmt` no longer silently no-ops (the `$GONEAT` subshell bug).
  This closes the gap that let Markdown formatting drift slip past the gates in v0.4.0.

## [0.4.0] - 2026-06-24

> **Minor — compile-safe SSOT asset embedding.** Makes every bundled SSOT asset
> (schemas, JSON-Schema metaschemas, foundry catalogs, telemetry taxonomy) resolve
> without the filesystem, so tsfulmen works fully inside a `bun build --compile`
> single-file binary — including standalone `serve`, schema discovery, and config
> validation. No public API removals; the new surface is additive. Engine floor
> unchanged (`>=22.12.0`). Full details in `docs/releases/v0.4.0.md`.

### Added

- **`@fulmenhq/tsfulmen/assets` — `AssetResolver` layer.** Central resolution for
  bundled SSOT assets with two backends: `FsAssetResolver` (on-disk) and
  `EmbeddedAssetResolver` (build-embedded generated modules). `resolveAssets()` /
  `getAssetResolver()` select via `TSFULMEN_ASSET_MODE` (`auto` | `fs` | `embedded`;
  default `auto` — filesystem when present, embedded otherwise). Logical paths are
  package-root-relative and validated against path traversal.
- **Embedded SSOT asset modules** (`src/assets/generated/`, checked in): per-domain
  manifests (metaschema, schemas, foundry catalogs, taxonomy) so loads resolve with
  no filesystem read in a compiled binary. Regenerated via `make embed-assets`;
  drift-guarded by `make verify-embedded-assets` (in `check-all`).
- **Compile-safety guards** (CI-enforced): `verify-embedded-compile` (in-binary
  read/enumerate **and** standalone `serve` from a temp cwd) and
  `verify-dist-asset-partition` (public entries stay lean; corpus in exactly one
  shared chunk; per-domain presence + size report).

### Changed

- **All SSOT asset loads now route through the `AssetResolver`** — schema registry
  discovery, validator metaschemas/vocabulary/`compileSchemaById`/cross-tree `$ref`
  resolution, foundry catalogs + signals catalog, and telemetry taxonomy — replacing
  `import.meta.url`/`__dirname`-relative `readFile`. `SchemaMetadata.path` is now a
  logical (resolver-relative) path. Fixes latent cwd/layout fragility in addition to
  enabling compile-safety.
- **Build emits shared chunks** (`tsup splitting: true`): the embedded corpus is
  deduped into one shared chunk rather than duplicated per entry, and public entry
  files stay lean. The full `dist/` tree drops to ~3.7 MB vs ~24 MB (~1.1 MB of that
  is JS across all entries plus one shared corpus chunk; the rest is type declarations
  and source maps). Published `dist/` now includes `chunk-*.js` (packed automatically
  via `files: ["dist"]`).
- **Synced Crucible SSOT `v0.4.14 → v0.4.15`** — fixes cross-schema `$ref`/`$id`
  vs. file-layout inconsistencies (observability/logging `$id` version-as-directory;
  module-manifest relative-ref correction) surfaced by the resolver repoint.

### Fixed

- **Standalone `serve`, schema discovery, and config validation work in
  `bun build --compile` single-file binaries** — the foundry signals catalog and the
  rest of the SSOT assets are no longer read from an absent on-disk tree.

## [0.3.3] - 2026-06-17

> **Patch — compile-safety ergonomics.** Two purely-additive API options that let `bun --compile` single-file binary consumers register a build-embedded identity and load embedded config without per-consumer workarounds — ahead of the larger v0.4.0 SSOT-asset-embedding work. No breaking changes; the existing exported `LoadConfigOptions` shape is unchanged; engine floor unchanged (`>=22.12.0`). Full details in `docs/releases/v0.3.3.md`.

### Added

- **`skipValidation` on `registerEmbeddedIdentity(data, options?)`** — symmetric with the existing `loadIdentity({ skipValidation })`. Lets a `bun --compile` binary register a CI-validated embedded identity without hitting the filesystem-backed schema registry (absent in a single-file binary). Parse / first-wins / deep-freeze semantics are unchanged; only schema validation is gated. New `RegisterEmbeddedIdentityOptions` type exported from `appidentity`.
- **Inline `defaults` / `schema` on `loadConfig`** — provide a pre-parsed `defaults` object and/or an inline `schema` string instead of file paths, so consumers embedding config at build time needn't write content to a temp file just to pass a path. Exposed via a new `LoadInlineConfigOptions` shape and a `loadConfig` overload; `defaults` is `structuredClone`'d so callers' embedded objects are never mutated.

### Changed

- **`loadConfig` options split into path-based and inline shapes** (additive). `LoadConfigOptions` keeps `defaultsPath: string` (required) exactly as before; the new `LoadInlineConfigOptions` carries `defaults` (required). Both extend a shared `BaseLoadConfigOptions` and are mutually exclusive at the type level (`?: never`); `loadConfig` is overloaded over the two. The existing exported `LoadConfigOptions` is unchanged — patch-compatible for strict TypeScript consumers.
- **`ConfigMetadata` diagnostics** — adds optional `defaultsSource: "path" | "inline"` and `schema.source: "path" | "inline" | null`. `defaultsPath` stays typed `string` (reports `""` for inline). Fixes a bug where, when both inline `schema` and `schemaPath` were given, `schema.path` mis-reported the unused `schemaPath` — inline now correctly reports `path: null`.

## [0.3.2] - 2026-06-17

> **Patch — app-identity follow-up.** Syncs the Crucible SSOT to v0.4.14 (which adds the formal `metadata.typescript` app-identity section) and promotes tsfulmen's interim custom `metadata.console_scripts` field to it. No code or behavior change; the only published delta is the refreshed bundled `crucible-ts` schemas. Full details in `docs/releases/v0.3.2.md`.

### Changed

- **Synced Crucible SSOT `v0.4.13 → v0.4.14`** (`.goneat/ssot-consumer.yaml` ref). Refreshes the bundled app-identity assets under `schemas/crucible-ts`, `config/crucible-ts`, and `docs/crucible-ts` — the schema now carries the optional `metadata.typescript` object (npm analogue of `metadata.python`: `package_name` + `console_scripts → package.json bin`), plus the `typescript-package` fixture and parity case.
- **Promoted `.fulmen/app.yaml` to `metadata.typescript`** — the package's three bins (`tsfulmen-schema`, `tsfulmen-signals`, `tsfulmen-prometheus`) move from the interim custom `metadata.console_scripts` field to the first-class `metadata.typescript` section now that Crucible defines it. (`.fulmen/app.yaml` is the repo's own identity and is not in the npm `files` payload.)

## [0.3.1] - 2026-06-15

> **Patch — compile-safety.** Makes tsfulmen safe to embed in `bun build --compile` single-file binaries. Fixes two blockers surfaced downstream by `forge-workhorse-tuvan`: the embedded CLIs shadowed the consumer's own program on import, and an eager WASM load crashed compiled binaries at startup. No breaking changes; Node engine floor unchanged (`>=22.12.0`). Shipped as five reviewed PRs (#13, #14, #15, #16, #17). Full details in `docs/releases/v0.3.1.md`.

### Fixed

- **CLI shadowing under `bun build --compile`** (#15) — the schema/signals/prometheus CLIs self-executed on import via a non-compile-safe main-module guard comparing `import.meta.url` to `process.argv[1]`; under `--compile` it fired for non-entry modules, so a compiled consumer importing `@fulmenhq/tsfulmen/schema` ran `tsfulmen-schema` instead of its own program. The library modules no longer parse argv on import; executables moved to dedicated bin entries out of the importable graph.
- **Compiled-binary WASM `ENOENT` crash** (#14) — bump `@3leaps/string-metrics-wasm` 0.3.8 → 0.3.10, fixing the eager top-level WASM load that `--compile` rewrites but does not embed. Consumers no longer need an `overrides` entry.

### Added

- **Package `bin` commands** `tsfulmen-schema`, `tsfulmen-signals`, `tsfulmen-prometheus` (#15) — the previously internal-only developer CLIs are now exposed as dedicated bin entrypoints (separate from the importable library surface). Additive; no existing API changes.
- **`.fulmen/app.yaml` app identity** (#16) — declares the package's Fulmen app identity (binary `tsfulmen`, vendor `fulmenhq`, category `sdk`) now that it ships executables; fixes the latent `make validate-app-identity` target. Not shipped in `files` (repo-own identity; must not shadow a consumer's discovery).

### Changed

- **`createPrometheusCLI()` pure factory** (#15) — extracted from the prometheus CLI's `main()`; also delivers the v0.3.0 `buildProgram()` testability follow-up.
- **CI: GitHub Actions off the Node 20 runtime** (#13) — `checkout`/`cache`/`upload-artifact`/`download-artifact` bumped to node24 majors ahead of GitHub's 2026-06-16 cutover; `setup-bun` normalized; invalid `cache:` input dropped.
- **CI: compiled-binary smoke guard** (#17) — new build-job step + `make verify-compile-smoke` that packs the tarball, compiles a fixture importing the schema (shadow) and similarity (WASM) surfaces, and asserts the consumer owns its CLI and WASM loads. Both 0.3.0 blockers shipped silently because nothing exercised `--compile`.

---

## [0.3.0] - 2026-06-06

> **Breaking (majors wave).** Migrates four major dependencies (archiver 8, pino 10, TypeScript 6, commander 15) and **raises the Node engine floor to `>=22.12.0`** (was `>=20.0.0`). No external consumers are affected (the galaxy runs Node 22+). Shipped as four reviewed PRs (#6, #9, #10, #11). Full details in `docs/releases/v0.3.0.md`.

### Breaking

- **Node engine floor `>=20.0.0` → `>=22.12.0`** (`package.json` `engines.node`). Driven by commander 15 (requires `node>=22.12.0` for `require(esm)`); also clears pino 10's Node-18 drop. Consumers must be on Node 22.12+.

### Security

- **archiver 7.0.1 → 8.0.0** — escapes the **unpatchable lodash 4.x advisories** that archiver 7 pulled transitively via `archiver-utils` (GHSA-r5fr-rjxr-66jc `_.template` code injection [high] + two `_.unset`/`_.omit` prototype-pollution advisories [moderate] — none have a fixed lodash 4.x, so dropping lodash was the only remedy). archiver 8 removes `archiver-utils`/`lodash` entirely; its `readdir-glob → minimatch` chain resolves to a patched `minimatch@10.2.x`. Net `bun audit`: **23 → 17** findings (15 → 11 high).

### Changed

- **archiver 8 API migration** (`src/fulpack/core.ts`) — archiver 8 is a ground-up ESM rewrite that replaced the callable `archiver(format, options)` factory with format-specific classes. Updated to `new TarArchive(...)` / `new ZipArchive(...)` and the imported `Archiver` type. No public-API or behavior change for fulpack (`create`/`extract`/`scan` unchanged); all 122 fulpack/test files green.
- **Local archiver v8 type shim** (`src/fulpack/archiver.d.ts`) — archiver 8 ships no types and `@types/archiver` is frozen on the removed v7 factory API, so `@types/archiver` was dropped in favor of a focused ambient `declare module "archiver"` covering the v8 surface fulpack uses. The shim leaks no `archiver` types into the published `dist` surface. **Remove the shim and restore `@types/archiver` once `@types/archiver@8` lands on DefinitelyTyped.**
- **pino 9.14.0 → 10.3.1** — clean major bump (no source changes). pino 10's only breaking change is dropping Node 18, satisfied by the wave's engine floor; pino remains CJS with a default export, so the `src/logging/logger.ts` integration is unchanged. tsfulmen uses custom redaction (`logging/middleware.ts`), not pino's `redact`/`censor`, so the v10.1.0 censor type change does not apply. Sinks are custom (not pino transports), so the thread-stream@4 / pino-abstract-transport@3 upgrades have no surface here. Added DEBUG/WARN severity-label coverage to complete the logger output assertions across all four methods.
- **commander 14.0.3 → 15.0.0** — commander 15 is ESM-only and requires `node>=22.12.0` (drives the engine-floor bump above). No source changes: tsfulmen is already ESM and all three CLIs (`foundry/signals`, `schema`, `telemetry/prometheus`) use the stable `import { Command }` API. The `schema export` command defines **standalone** negated flags (`--no-provenance`, `--no-validate`); commander 15's parsing change affects only **paired** positive+negative option definitions (e.g. both `--foo` and `--no-foo`), which tsfulmen does not use, so standalone `--no-*` behavior is unchanged (verified: `schema export --no-provenance --no-validate` works under v15). Validated by smoke-testing the CLIs under v15 at the parse level (help rendering, subcommands, `--json`, the `--no-*` flags above) plus the existing CLI-logic tests. The CLIs `program.parse()` on import, so commander-level arg-parse unit tests would need an `import.meta.main` guard + extracted `buildProgram()` (tracked as a testability follow-up, not part of this bump). _Note: `telemetry/prometheus` `export`/`validate` actions exercise downstream exporter logic that requires a populated `TelemetryRegistry`; those fail in a bare standalone CLI invocation (pre-existing, unrelated to commander — parsing succeeds, the `RefreshError` originates in `exporter.ts`)._
- **TypeScript (dev) 5.9.3 → 6.0.3** — compiler bump, no `src/` changes. The `tsconfig.json` already sets all options explicitly (`target`/`module`/`lib` ES2022, `moduleResolution: bundler`, `esModuleInterop: true`, `strict`, `skipLibCheck`) and uses none of the options TS 6 removed (`outFile`, `classic`/`node10` resolution, `importsNotUsedAsValues`, etc.), so the default changes don't apply. **Added `ignoreDeprecations: "6.0"`** to `tsconfig.json`: the `.d.ts` build (tsup 8.5.1) injects `baseUrl: "."` into the declaration compiler options (`rollup-plugin-dts` path), and TS 6 errors on the now-deprecated `baseUrl` (`TS5101`) — `ignoreDeprecations` is the TS-sanctioned 6.x-transition opt-out (remove once tsup stops injecting `baseUrl` or before TS 7). Typecheck, full `tsup` `.d.ts` emit, and the `validate:exports`/`validate:types`/`validate:imports` consumer-surface suite all pass under 6.0.3.

### Fixed

- **Node 25 test teardown** — `src/config/__tests__/loader.test.ts` used the deprecated `fs.rmdir(path, { recursive: true })`, which is a deprecation warning on Node ≤24 but a hard failure on Node 25.x. Switched to `fs.rm(path, { recursive: true, force: true })` (surfaced during the pino 10 review on Node 25.8.0).

---

## [0.2.10] - 2026-06-05

### Security

- **vitest 4.0.18 → 4.1.8** — clears **CRITICAL** GHSA-5xrq-8626-4rwp (vitest UI-server arbitrary file read/exec). The dependency wave also clears direct-dep advisories in ajv (8.20.0), picomatch (4.0.4), yaml (2.9.0), and fastify (5.8.5). Remaining `bun audit` findings are all transitive (archiver→lodash, vitest→vite/postcss, plus residual ajv/fast-uri/picomatch slots pulled by other deps) — tracked for a follow-up wave.

### Changed

- **Synced Crucible SSOT to v0.4.13** (`ssot-consumer` ref v0.4.12 → v0.4.13): agentic role catalog `devlead`/`devrev`/`qa` → v1.0.1 (contract-parity), plus goneat v0.5.12 YAML formatting alignment across the synced `config/crucible-ts` and `schemas/crucible-ts` assets.
- **CI hardening**: `actions/download-artifact@v4 → @v4.1.3` (clears GHSA-cxww-7g56-2vh6 zip-slip), `oven-sh/setup-bun@v1 → @v2`, and `BUN_VERSION 1.2.22 → 1.3.9` (aligned with the local toolchain) in `ci.yml` + `release.yml`; **goneat pin v0.5.12 → v0.5.13** (Makefile + workflow `GONEAT_VERSION`) — picks up the `goneat format --check` YAML false-positive fix.
- **Dependency wave (v0.2.10, minor/patch — no majors)**: vitest / @vitest/coverage-v8 / @vitest/ui → 4.1.8; @biomejs/biome → 2.4.16 (+ `biome.json` `$schema`); tsx → 4.22.4; prettier → 3.8.3; @types/node → 25.9.1; @types/bun → 1.3.14; @types/picomatch → 4.0.3; fastify → 5.8.5; ajv → 8.20.0; picomatch → 4.0.4; tar-stream → 3.2.0; yaml → 2.9.0; pino → 9.14.0 (held on 9.x). Deferred majors: TypeScript 6, pino 10, commander 15, archiver 8.

### Fixed

- **picomatch options**: dropped the no-op `posixSlashes` option in `pathfinder/ignore.ts` (removed from `@types/picomatch` 4.0.3; picomatch never honored it at runtime — zero behavior change), plus biome 2.4.16 import-ordering auto-fixes.

---

## [0.2.8] - 2026-02-20

### Added

- **Typed Role Catalog API** (`@fulmenhq/tsfulmen/crucible`) - Programmatic access to Crucible agentic role prompts
  - `listRoleSlugs()` — list available roles (sorted, README excluded)
  - `loadRole(slug)` — load a single role with full `RolePrompt` typing
  - `loadRoleCatalog()` — load all roles as `ReadonlyMap<string, RolePrompt>`
  - 6 exported types: `RolePrompt`, `RoleMindset`, `RoleEscalation`, `RoleExample`, `RoleRequiredReading`, `RoleRequiredReadingFile`
  - Slug validation (`^[a-z][a-z0-9]*$`), `AssetNotFoundError` with fuzzy suggestions
  - Telemetry integration via `foundry_lookup_count` counter

### Changed

- **Crucible SSOT** — Synced to v0.4.12
  - 14 role YAMLs now in `config/crucible-ts/agentic/roles/`
  - Roles: cicd, cxotech, dataeng, deliverylead, devlead, devrev, entarch, infoarch, infraeng, prodmktg, qa, releng, secrev, uxdev

### Fixed

- **Security: ajv ReDoS** — Bumped ajv `^8.17.1` → `^8.18.0` (GHSA-2g4f)
- **Security: fastify Content-Type bypass** — Bumped fastify `^5.2.0` → `^5.7.4` (GHSA-jx2c, GHSA-mrq3)
- **ajv-formats type compatibility** — Widened type cast in `ajv-formats.ts` for ajv@8.18+ DTS generation

### Infrastructure

- **Biome** — Upgraded `^2.2.5` → `^2.4.3` with schema update; fixed folder ignore patterns and import ordering
- **TypeScript** — Upgraded `^5.7.2` → `^5.9.3`
- **Type definitions** — `@types/node` `^22.9.0` → `^25.3.0`, `@types/archiver` `^6.0.2` → `^7.0.0`
- **Minor bumps** — commander, yaml, @types/bun, @types/express, prettier, tsup, tsx

### Documentation

- **Crucible Assets Guide** — Added comprehensive role catalog section to `docs/guides/crucible-assets.md`
  - Quick start, full type reference, error handling, common patterns
  - Migration guide for repos doing manual YAML loading (e.g., brooklyn-mcp)

---

## [0.2.7] - 2026-02-03

### Fixed

- **GitHub Release Automation** - Replaced action-gh-release with gh CLI for reliable release creation
  - Fixes issue where releases were created at untagged URLs
  - Releases now publish immediately (no draft state)
  - Simplified library release process (no manual signing ceremony)

### Documentation

- **Process Discipline** - Enhanced release documentation with v0.2.5 lessons learned
  - Added incident report: docs/ops/incidents/2026-02-03-v0.2.5-release-failure.md
  - Simplified docs/releases/v0.2.6.md (moved technical details to incident report)
  - Updated docs/publishing.md with ESM gotchas and CI timeout patterns

---

## [0.2.6] - 2026-02-03

### Fixed

- **ESM Imports** - Added `.js` extensions to ajv subpath imports for ESM compatibility
  - Fixes ERR_MODULE_NOT_FOUND when package installed via npm
  - Added `.js` to `ajv/dist/2019` and `ajv/dist/2020` imports in schema validator
- **Test Timeout** - Added 5-second timeout to goneat spawn in isGoneatAvailable()
  - Prevents test hanging indefinitely in CI when goneat not in PATH
  - Resolves 60-second timeout failure in prepublish test suite

### Notes

- v0.2.5 was published with broken ESM imports and cannot be republished
- v0.2.6 supersedes v0.2.5 with both critical bugfixes

---

## [0.2.5] - 2026-02-03 **[BROKEN - DO NOT USE]**

### Status

**⚠️ This version is broken and should not be used. Use v0.2.6 instead.**

### Fixed

- **Release Workflow** - Fixed post-release verification to use ESM imports instead of require()
  - Resolves ERR_PACKAGE_PATH_NOT_EXPORTED error in verify job
  - Package is ESM-only, verification now correctly uses dynamic import()

### Known Issues

- **ESM Import Error** - Missing `.js` extensions on ajv subpath imports causes ERR_MODULE_NOT_FOUND
- Published from commit 07420a9 without running `make verify-local-install` (violated RELEASE_CHECKLIST.md)

---

## [0.2.4] - 2026-02-01

### Infrastructure

- **Automated Release Workflow** - Added GitHub Actions workflow with npm OIDC trusted publishing
  - Automatic GitHub release creation on tag push
  - npm package publishing via OIDC (no NPM_TOKEN secrets required)
  - Automatic provenance attestation for supply chain security
  - Deployment protection with manual approval gate
  - Post-release verification (npm install + smoke test)
  - No manual npm publish or GitHub release creation required

---

## [0.2.3] - 2026-01-28

### Changed

- **Vitest Upgrade** - Updated test framework from v2.1.9 to v4.0.18
  - Resolves 70 Go stdlib CVEs in bundled esbuild binaries (dev/CI dependencies only)
  - Critical vulnerabilities reduced from 6 to 0
  - Test execution 32% faster (38s vs 56s)
  - No breaking changes to test suite

### Security

- **CVE Remediation** - Eliminated critical Go 1.20.12 vulnerabilities in vite's nested esbuild
  - Before: 94 findings (6 critical, 34 high, 54 medium)
  - After: 24 findings (0 critical, 10 high, 14 medium)
  - Remaining findings are recent 2025 CVEs in Go 1.25.5 (not legacy issues)
  - **Note**: All vulnerabilities are in dev/CI tooling (esbuild binaries); production code surface has 0 findings

---

## [0.2.2] - 2026-01-28

**Skipped** - Version number consumed by npm publish workflow reading local package.json before version bump completed. No package published to npm under this version.

---

## [0.2.1] - 2026-01-27

### Changed

- **Lifecycle Phase** - Project graduates from `alpha` to `beta` per Repository Lifecycle Standard
  - 71% line coverage (above 60% beta threshold)
  - Feature-complete modules with stable APIs
  - Documentation kept current

### Added

- **Schema Multi-Dialect Support** - Meta-validation and compilation now supports JSON Schema drafts draft-04, draft-06, draft-07, draft-2019-09, and draft-2020-12
  - Uses Crucible v0.4.9 meta catalog with bundled metaschemas and vocabulary schemas
  - Dialect auto-detection from `$schema` declaration
  - Per-dialect AJV instance caching for performance

- **Improved Schema Validation** - `validateSchema()` now validates schemas against their declared `$schema` dialect (not just "can AJV compile it")
  - Two-phase validation: meta-validation against dialect, then compilation check
  - Better error messages for dialect-specific violations

- **Fulencode Module** (`@fulmenhq/tsfulmen/fulencode`) - Canonical encoding/decoding facade
  - **Core API**: `fulencode.encode()` / `fulencode.decode()` for consistent interface
  - **Binary Encodings**: base64, base64url, base64_raw, hex, base32, base32hex
  - **Text Encodings**: utf-8, utf-16le, utf-16be, iso-8859-1, ascii
  - **Features**: padding control, line wrapping, whitespace handling, checksum computation (sha256, xxh3-128)
  - **Error Handling**: Structured `FulencodeError` with operation context and error codes
  - Standard entry point for future non-stdlib encodings

### Changed

- **Crucible SSOT** - Updated to v0.4.9
  - Bundled JSON Schema metaschemas for offline validation
  - Meta catalog with draft-04 through draft-2020-12 vocabulary schemas

- **Test Coverage Improvements** - Overall coverage improved from 63.4% to 71.16%
  - fulencode: 52.8% → 99.6% (+46.8%)
  - fulpack: 41.7% → 72.5% (+30.8%)
  - schema: 51.2% → 70.1% (+18.9%)
  - pathfinder: 77.4% → 88.3% (+10.9%)

---

## [0.2.0] - 2026-01-13

### Added

- **Trust Anchor Bootstrap** - New `scripts/make-bootstrap.sh` implementing sfetch → goneat trust pyramid
  - Cryptographic verification of toolchain via minisign signatures
  - Foundation scope tools installation via `goneat doctor tools --scope foundation`
  - Consistent with pyfulmen/rsfulmen bootstrap patterns

- **Package Cooling Policy** (`.goneat/dependencies.yaml`) - Supply chain security controls
  - 7-day cooling period for new packages
  - Minimum download thresholds (100 total, 10 recent)
  - Exception for `@fulmenhq/*` organization packages
  - License compliance: forbidden GPL/LGPL/AGPL/MPL/CDDL

- **License Audit Target** (`make license-audit`) - Automated forbidden license detection
  - Generates `dist/reports/license-inventory.csv`
  - Integrated into `make check-all` and pre-push hooks

- **Signals Module Entry Point** - New `@fulmenhq/tsfulmen/signals` for direct signal handling access

- **Embedded App Identity Fallback** - Resilient identity discovery when `.fulmen/app.yaml` not in ancestor path

### Changed

- **Role-Based Agent Model** - Migrated from named identities to functional roles
  - AGENTS.md rewritten for devlead/devrev/infoarch/entarch/secrev roles
  - MAINTAINERS.md updated (removed AI Co-Maintainers section)
  - ADR frontmatter updated to use role slugs
  - Attribution format: `Generated by <Model> via <Interface>` with `Role:` trailer

- **Crucible SSOT** - Updated to v0.4.8
  - Role catalog expanded: devlead, devrev, infoarch, entarch, secrev, cicd, dataeng, prodmktg, uxdev, qa
  - Signal resolution standard with cross-language fixtures
  - TUI design system schemas (`schemas/crucible-ts/design/`)
  - OpenAPI spec coverage standard (ADR-0014)
  - Ecosystem branding configuration (`config/crucible-ts/branding/`)
  - Similarity module promoted to dedicated path (`config/crucible-ts/library/similarity/`)
  - Canonical URI resolution standard for spec publishing

- **Makefile Refactoring** - Adopted GONEAT_RESOLVE/SFETCH_RESOLVE patterns
  - Bumped GONEAT_VERSION to v0.5.1
  - Pre-push hooks now include `dependencies` category assessment
  - All goneat invocations use consistent resolution logic

- **Tools Configuration** (`.goneat/tools.yaml`) - Added foundation scope
  - Tools: actionlint, ripgrep, jq, yq, bun, yamlfmt
  - Platform-specific installer priorities

- **YAML Formatting** - Added `.yamlfmt` configuration for consistent YAML styling

---

## [0.1.14] - 2025-11-28

### Added

- **Unified Hashing Stack** (`@fulmenhq/tsfulmen/fulhash`) - Consolidated hashing implementations on `hash-wasm`
  - Added support for **CRC32** and **CRC32C** algorithms (block and streaming)
  - Implemented `multiHash()` for efficient single-pass multi-algorithm hashing
  - Implemented `verify()` for checksum validation
  - Benchmarked performance: XXH3-128 (~5GB/s), SHA-256 (~2GB/s), CRC (~1.2GB/s)
  - Added comprehensive tests for streaming, concurrency, and encoding handling

### Changed

- **Crucible SSOT** - Updated to v0.2.20 (syncs latest fulhash types)
- **Dependency Cleanup** - Removed `crc-32` and `fast-crc32c` in favor of `hash-wasm` consolidation
- **Bug Fixes**:
  - Fixed `Digest.parse` to support 8-char CRC checksums
  - Fixed XXH3 encoding handling for non-UTF8 inputs
  - Improved `MultiHashResult` typing and deduplication

---

## [0.1.13] - 2025-11-20

### Fixed

- **Critical: Telemetry module exports** - Fixed missing `dist/telemetry/http/` and `dist/telemetry/prometheus/` directories in v0.1.11 published package. Updated `tsup.config.ts` to include submodule entries and added missing `./telemetry/http` export to `package.json`. Modules now build correctly and are accessible to consumers.

### Added

- **Package Integrity Validation** - Six automated validation scripts that run before publish to prevent incomplete packages:
  - `validate-exports.ts` - Verifies all package.json exports exist in dist/
  - `validate-tsup-config.ts` - Ensures tsup entries match package exports
  - `validate-source-modules.ts` - Detects source modules missing build configuration
  - `validate-package-contents.ts` - Validates npm pack structure completeness
  - `validate-imports.ts` - Simulates consumer imports to catch runtime errors
  - `validate-types.ts` - Verifies .d.ts files exist for all .js files
- **Makefile validation targets** - Individual and combined targets (`make validate-all`)
- **prepublishOnly hook integration** - Validation runs automatically before npm publish
- **Internal module markers** - `.no-export` files for intentional internal modules (exit-codes, signals, fulpack)

### Changed

- **HTTP Middleware Type Safety** - Enhanced TypeScript types for framework integrations:
  - Added optional peerDependencies for `@types/express` and `fastify`
  - Created `src/telemetry/http/types.ts` with cross-framework type interfaces
  - Replaced 13 undocumented `any` types with proper framework types
  - Express: `ExpressRequest`, `ExpressResponse`, `NextFunction`
  - Fastify: `FastifyInstance`, `FastifyRequest`, `FastifyReply`, `FastifyPluginCallback`
  - Bun: Native `Request`/`Response` types
  - Retained 5 justified `any` casts with documentation for Fastify runtime properties

---

## [0.1.11] - 2025-11-17

### Added

- **HTTP Server Metrics** (`@fulmenhq/tsfulmen/telemetry/http`) - Type-safe HTTP instrumentation with Crucible v0.2.18 taxonomy
  - **Core Helpers**:
    - `recordHttpRequest()` - Records all 5 HTTP metrics with automatic unit conversion (ms → seconds)
    - `trackActiveRequest()` - Active requests gauge management with cleanup
    - AppIdentity integration for automatic service label defaults
  - **Framework Middleware**:
    - `createHttpMetricsMiddleware()` - Express/Connect-compatible middleware
    - `createFastifyMetricsPlugin()` - Fastify plugin with hooks
    - `createBunMetricsHandler()` - Bun.serve fetch handler wrapper
  - **Metrics Emitted** (Crucible v0.2.18):
    - `http_requests_total` - Counter with method/route/status/service labels
    - `http_request_duration_seconds` - Histogram with automatic ms → seconds conversion
    - `http_request_size_bytes` - Optional request size histogram
    - `http_response_size_bytes` - Optional response size histogram
    - `http_active_requests` - Active requests gauge
  - **Features**:
    - Configurable route normalizers (prevents cardinality explosion)
    - Optional body size tracking (performance-conscious, disabled by default)
    - Custom method/status extractors for framework flexibility
    - No unsafe TypeScript casts, full type safety
  - **Documentation**:
    - Comprehensive HTTP metrics guide with framework examples
    - Troubleshooting section (6+ common issues with solutions)
    - Production recommendations and best practices
    - Framework integration notes (Express, Fastify, Bun, Node.js HTTP)
  - **Test Coverage**: 40+ tests (100% coverage of helpers module)
  - **Quality**: All tests passing, typecheck clean, lint clean

- **Logging Middleware & Secure Redaction** (`@fulmenhq/tsfulmen/logging`) - STRUCTURED profile middleware pipeline with secure-by-default redaction
  - **Middleware Pipeline Support**:
    - Middleware execution for STRUCTURED and ENTERPRISE profiles
    - Child loggers inherit parent middleware chain and bindings
    - Severity adjustment support (middleware can modify event severity)
    - Middleware chain execution before Pino emission
  - **Built-in Middleware**:
    - `RedactSecretsMiddleware` - Enhanced with gofulmen-aligned patterns and field names
    - `AddFieldsMiddleware` - Inject context fields into log events
    - `TransformMiddleware` - Custom event transformations
  - **Helper Function**:
    - `createStructuredLoggerWithRedaction()` - Secure-by-default structured logger
    - Default redaction patterns: SECRET\_*, *TOKEN*, *KEY\*, Base64 blobs, emails, credit cards
    - Default field names (case-insensitive): password, token, apiKey, authorization, secret, cardNumber, cvv, ssn
    - Customization options: customPatterns, customFields, useDefaultPatterns (opt-out)
    - File output support with redaction enabled
  - **Security Model**:
    - Redaction enabled by default when using helper function
    - Gofulmen-aligned patterns for cross-language consistency
    - Case-insensitive field matching (O(1) lookup)
    - Pattern scanning with 10KB threshold optimization
  - **Performance**:
    - Pattern scanning skips strings >10KB to avoid performance degradation
    - Field-based redaction (O(1)) always applies
    - Minimal middleware overhead (<5% for typical events)
    - Pre-compiled regex patterns and lowercase field maps
  - **Documentation**:
    - Comprehensive logging README (789 lines) with 35+ code examples
    - Main README Progressive Logging section with before/after examples
    - API reference for all middleware types and helper functions
    - Troubleshooting guide with 4 common scenarios
    - Migration guide from simple to structured to secure logging
  - **Test Coverage**: 12 new integration tests (121 total logging tests)
  - **Quality**: All tests passing (1749 tests), typecheck clean, fully documented

---

## [0.1.10] - 2025-11-17

### Fixed

- **Critical: Signal catalog loading in installed packages** - Fixed path resolution bug that prevented signals catalog from loading when package was installed via npm. The bundled code in `dist/foundry/index.js` was using incorrect relative paths (`../../../config` instead of `../../config`) due to tsup bundling behavior. Added runtime path detection to handle both development (source files) and production (bundled files) contexts.
- **Pre-publish verification** - Added `scripts/verify-local-install.ts` and `make verify-local-install` target to catch path resolution bugs before publishing. This script packs the package locally, installs it to a temp directory, and tests catalog loading in the installed context.

### Added

- Runtime path detection in signals catalog loader (src/foundry/signals/catalog.ts:23-30)
- Pre-publish integration test (scripts/verify-local-install.ts)
- Makefile target `verify-local-install` for pre-publish verification

### Changed

- Signals catalog path resolution now detects whether running from source (`src/`) or dist (`dist/`) and adjusts paths accordingly

---

## [0.1.9] - 2025-11-16 [DEPRECATED - Non-functional]

**⚠️ DO NOT USE**: This version has a critical bug where catalog loading fails in installed packages. Use v0.1.10 or later.

### Added

- **Fulpack Module** (`@fulmenhq/tsfulmen/fulpack`) - Security-first archive operations for TAR, TAR.GZ, ZIP, and GZIP formats
  - **Five Canonical Operations**:
    - `create()` - Create archives from files/directories with configurable compression
    - `extract()` - Extract archives with comprehensive security checks
    - `scan()` - List archive contents without extraction (Pathfinder integration backend)
    - `verify()` - Validate archive integrity and security before extraction
    - `info()` - Get quick archive metadata (format, size, compression ratio)
  - **Security-First Design**:
    - Path traversal protection (rejects `../` and absolute paths)
    - Decompression bomb detection (size/ratio/entry count limits)
    - Symlink safety validation (prevents directory escapes)
    - Checksum verification via fulhash integration (SHA-256, xxh3-128)
  - **Four Archive Formats**:
    - TAR (uncompressed) - Maximum speed for pre-compressed data
    - TAR.GZ (gzip) - General purpose with best compatibility
    - ZIP (deflate) - Windows compatibility and random access
    - GZIP - Single file compression
  - **Pathfinder Integration**: `scan()` serves as backend for archive discovery
  - **Comprehensive Documentation**: Full API reference, security guide, format selection guide, and usage examples
  - **Test Coverage**: 20 tests covering all operations and security checks
  - **Error Handling**: Structured `FulpackOperationError` with operation context and security violation details

- **Pathfinder Repository Root Discovery** (`findRepositoryRoot`) - Secure upward traversal to find repository markers
  - **Security-First Design**:
    - Boundary enforcement (home directory/explicit/filesystem root)
    - Max depth limiting (default 10 levels)
    - Symlink loop detection (opt-in with `followSymlinks=true`)
    - Path constraint validation for workspace boundaries
    - Cross-platform support (POSIX root, Windows drives, UNC paths)
  - **Predefined Marker Sets**: GitMarkers, NodeMarkers, PythonMarkers, GoModMarkers, MonorepoMarkers
  - **Flexible Search**: Stop at first marker (default) or find deepest (monorepo root)
  - **Helper Functions**: `withMaxDepth`, `withBoundary`, `withStopAtFirst`, `withConstraint`, `withFollowSymlinks`
  - **Comprehensive Errors**: Structured errors with codes (REPOSITORY_NOT_FOUND, INVALID_BOUNDARY, TRAVERSAL_LOOP, etc.)
  - **Test Coverage**: 26 tests covering security, boundary enforcement, and cross-platform behavior
  - **Complete Documentation**: Full pathfinder README with API reference, safe usage patterns, and migration guide

---

## [0.1.8] - 2025-11-08

**Remote Sync Infrastructure** - Upgraded to goneat v0.3.4 with force-remote configuration and improved build artifact testing.

### Fixed

- **Verification Script TypeScript Errors**:
  - Fixed incorrect default import for `tmpdir` from `node:os`
  - Corrected `run()` function return type to handle `Buffer | string`
  - Added `'ignore'` to stdio type union
  - Removed unused `existsSync` import
- **Missing await on async catalog functions**: Added proper `await` to `getSignalsVersion()` call in verification script
- **Build Artifacts Test Failure**: Fixed test expecting built `dist/` artifacts by ensuring build runs before tests

### Added

- **Unit Tests for Verification Script**: Created `scripts/__tests__/verify-published-package.test.ts` with 5 tests
  - Validates TypeScript compilation
  - Checks async/await usage for all catalog functions
  - Verifies VERSION export validation logic
  - Ensures proper cleanup in finally block
  - Validates stdio options correctness
- **Remote-Only Sync Configuration**: Updated `.goneat/ssot-consumer.yaml` with new `force_remote: true` field
  - Replaces deprecated `method: remote` with standardized `force_remote: true`
  - Ensures CI/CD and fresh clones always use remote Crucible v0.2.8
  - Prevents accidental local sync from `../crucible` directories

### Changed

- **Goneat Upgrade**: Updated from v0.3.3 to v0.3.4 with new force-remote capabilities
- **SSOT Configuration**: Migrated to new goneat v0.3.4 schema with `force_remote` field support
- **Makefile Sync Target**: Uses `--force-remote` flag to override any local auto-detection
- **Provenance Tracking**: Enhanced provenance metadata shows `forced_remote: true` and `forced_by: flag`

### Meta

- Addresses the "chicken and egg" problem: verification tooling now has its own verification tests
- Ensures code quality checks are not dismissed - all TypeScript errors resolved
- Guarantees reproducible remote syncs for all users regardless of local directory structure

---

## [0.1.7] - 2025-11-06

**Release Infrastructure** - Automated version consistency checks and workflow improvements to prevent version drift.

### Fixed

- **VERSION Constant Drift**: VERSION exported from code now automatically synchronized with package.json
  - Enhanced `scripts/version-sync.ts` to update `src/index.ts` VERSION constant
  - Added VERSION consistency verification to `scripts/verify-package-artifacts.ts`
  - Prevents mismatch between package.json version and runtime VERSION export (issue found in v0.1.6)

### Changed

- **Makefile Improvements**:
  - Updated `prepush` target to run `fmt` before `check-all`
  - Ensures formatting is applied before quality checks
- **Bootstrap Process**: Verified `./bin/goneat` installation via tools.yaml download method works correctly

### Infrastructure

- Pre-publish artifact verification now validates VERSION consistency
- Automated version synchronization across package.json and source code
- Improved release workflow to catch version drift issues early

**Note**: v0.1.6 was published to npm but had VERSION constant mismatch (package.json: 0.1.6, exported: 0.1.5). GitHub release v0.1.6 was removed. This release fixes that infrastructure gap.

---

## [0.1.6] - 2025-11-06

**Skipped** - Published to npm but not released on GitHub due to VERSION constant mismatch discovered post-publish. See v0.1.7 for details and fixes.

### Issues

- VERSION constant exported `'0.1.5'` while package.json declared `0.1.6`
- GitHub release removed; npm package remains but is not recommended
- Users should upgrade to v0.1.7 or later

---

## [0.1.5] - 2025-11-05

**Application Identity Module** - Complete implementation of Crucible app-identity standard v1.0.0 with discovery, caching, validation, and CLI tooling.

### Added

- **App Identity Module** (`@fulmenhq/tsfulmen/appidentity`)
  - **Core Functions**: `loadIdentity()`, `getCachedIdentity()`, `clearIdentityCache()`
  - **Discovery Algorithm**: 3-tier precedence (explicit path → `FULMEN_APP_IDENTITY_PATH` → ancestor search)
    - Configurable max search depth (20 ancestors default)
    - Rich error messages with searched paths
  - **Schema Validation**: Validates against `app-identity/v1.0.0` schema via existing registry
    - Deep freezing for immutability (custom `deepFreeze()` utility)
    - Optional validation bypass for test scenarios
  - **Helper Functions**: 8 convenience accessors
    - `getBinaryName()`, `getVendor()`, `getEnvPrefix()`, `getConfigName()`
    - `getTelemetryNamespace()` with fallback to binary_name
    - `getConfigIdentifiers()` returns frozen tuple for config paths
    - `buildEnvVar()` with character normalization (`[^A-Z0-9_]` → `_`)
    - `getEnvVar()` with default value support
  - **Process-Level Caching**: Singleton cache with `skipCache` option
  - **Test Injection**: `identity` parameter bypasses filesystem and validation
  - **CLI Commands**: `identity-show` and `identity-validate`
    - Pretty and JSON output formats
    - Proper exit codes (0, 51, 60) per Foundry catalog
  - **Makefile Integration**:
    - `make validate-app-identity` - Quick validation
    - `make verify-app-identity-parity` - Cross-language parity check
  - **Parity Verification**: `scripts/verify-app-identity.ts` validates against Crucible snapshot
    - 9 test cases (4 valid + 5 invalid)
    - Stricter error type matching (fails on type mismatch)
  - **Comprehensive Testing**: 93 test cases, 96.09% line coverage
    - Type inference, discovery precedence, caching behavior
    - Schema validation, error handling, CLI exit codes
    - All fixtures from Crucible v0.2.4

- **Signal Handling Module** (`@fulmenhq/tsfulmen/foundry/signals`)
  - **Signal Catalog**: Load and query Crucible's canonical signal definitions (POSIX + Windows)
    - `getSignalsVersion()`, `listSignals()`, `getSignal()`, `listBehaviors()`, `getBehavior()`
    - Full behavior metadata (exit codes, default actions, retry hints, OS mappings)
  - **Platform Capabilities**: Runtime detection and guards
    - `isPOSIX()`, `isWindows()`, `supportsSignal()`, `supportsSignalExitCodes()`
    - `ensureSupported()`, `ensurePOSIX()`, `ensureWindows()` with actionable errors
  - **Signal Manager**: Registration and lifecycle management
    - `createSignalManager()` with FIFO execution, priority overrides, timeout enforcement (30s default)
    - `register()`, `unregister()`, `trigger()`, `shutdown()`, `isRegistered()`
    - Comprehensive logging and telemetry (`fulmen.signal.*` events)
  - **Windows Fallback**: Structured guidance for unsupported signals
    - `handleWindowsFallback()` logs at INFO, emits telemetry, returns no-op registration
    - `getHttpFallbackGuidance()` provides HTTP endpoint scaffolding instructions
  - **Double-Tap Logic**: Ctrl+C debounce with configurable window (2s default)
    - `createDoubleTapTracker()`, `handleDoubleTap()`, immediate exit on second tap (exit 130)
  - **Convenience Wrappers**: Common signal patterns
    - `onShutdown()` (SIGTERM/SIGINT), `onReload()` (SIGHUP), `onUSR1()`, `onUSR2()`
    - `onEmergencyQuit()` (SIGQUIT), `onAnyShutdown()` (all shutdown signals)
  - **Config Reload Helper**: Schema-validated configuration reloading
    - `createConfigReloadHandler()` validates via TSFulmen schema module before restart
    - `ConfigReloadTracker` tracks reload attempts, successes, failures
  - **HTTP Endpoint Helper**: Framework-agnostic signal triggering via HTTP
    - `createSignalEndpoint()` - POST /admin/signal handler with auth/rate-limiting hooks
    - `createBearerTokenAuth()`, `createSimpleRateLimiter()` - production-ready examples
    - Platform-aware: serves Windows deployments, enhances POSIX observability
  - **Comprehensive Testing**: 180 test cases covering all modules
    - Parity tests against Crucible fixtures and snapshot
    - Unit tests for manager, timeout, priority, double-tap, platform detection
    - Integration tests for config reload, HTTP helper, concurrency

### Changed

- **buildEnvVar**: Now normalizes invalid characters (hyphens, dots, etc.) to underscores
- **Exit Codes**: Fixed SIGUSR1/SIGUSR2 codes to use BSD values (159/160) for platform consistency
  - Examples:
    - `'database-url'` → `'MYAPP_DATABASE_URL'`
    - `'my.config'` → `'MYAPP_MY_CONFIG'`
- **CLI Entry Point**: Added main execution block to `src/schema/cli.ts`
- **Version**: Bumped to 0.1.5 across all metadata

### Performance

- **FulHash Small Input Optimization** (22x faster)
  - One-shot XXH3-128 operations now use cached `xxhash128()` helper from hash-wasm
  - Small input performance: 0.132ms → 0.006ms per operation (182,265 ops/sec)
  - XXH3-128 now correctly outperforms SHA-256 for all input sizes
  - Large input throughput maintained (>4 GB/s)
  - Streaming API consistency improved (variance reduced from ±97% to ±5%)
  - See `.plans/active/v0.1.5/fulhash-performance-comparison.md` for detailed benchmarks

### Documentation

- **README.md**: Added Application Identity section with usage examples
- **docs/tsfulmen_overview.md**: Updated module catalog with app-identity entry
- **docs/crucible-ts/guides/consuming-crucible-assets.md**: Added identity integration examples
- **AGENTS.md**: Added caveat about `bun test` vs `bun run test`

### Dependencies

- Synced with Crucible v0.2.4 app-identity schema and fixtures
- No new external dependencies

---

<!-- Older releases (v0.1.3 and earlier) archived in docs/releases/ -->
