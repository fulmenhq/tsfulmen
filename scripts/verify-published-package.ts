#!/usr/bin/env bun
/**
 * Post-publish verification for @fulmenhq/tsfulmen.
 *
 * Installs the package in a temporary directory, performs smoke tests on key APIs,
 * and ensures recent modules (signals, fulhash, appidentity) behave as expected.
 *
 * Usage:
 *   bunx tsx scripts/verify-published-package.ts          # verify latest
 *   bunx tsx scripts/verify-published-package.ts 0.1.5    # verify specific version
 */

import { execSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PACKAGE_NAME = "@fulmenhq/tsfulmen";
const versionArg = process.argv[2] ?? "latest";
const packageSpec = versionArg === "latest" ? PACKAGE_NAME : `${PACKAGE_NAME}@${versionArg}`;

const tempDir = mkdtempSync(join(tmpdir(), "verify-tsfulmen-"));
console.log("📁 Temporary directory:", tempDir);

function run(
  command: string,
  options: { cwd?: string; stdio?: "pipe" | "inherit" | "ignore" } = {},
): Buffer | string {
  const stdio = options.stdio ?? "inherit";
  const result = execSync(command, { stdio, cwd: options.cwd });
  return stdio === "pipe" ? result : (result?.toString() ?? "");
}

let exitCode = 0;

try {
  process.chdir(tempDir);

  console.log("\n🔧 Initialising test project...");
  run("npm init -y", { stdio: "ignore" });

  console.log(`📥 Installing ${packageSpec} ...`);
  run(`npm install ${packageSpec}`, { stdio: "inherit" });

  const installedPkgJsonPath = join(
    tempDir,
    "node_modules",
    "@fulmenhq",
    "tsfulmen",
    "package.json",
  );
  const installedMeta = JSON.parse(readFileSync(installedPkgJsonPath, "utf8")) as {
    version: string;
  };
  console.log("✅ Installed version:", installedMeta.version);

  console.log("\n🧪 Running smoke tests...");
  const testFile = join(tempDir, "verify.mjs");
  const testCode = `
import assert from 'node:assert/strict';
import { VERSION } from '@fulmenhq/tsfulmen';
import { hash } from '@fulmenhq/tsfulmen/fulhash';
import { exitCodes, getExitCodeInfo } from '@fulmenhq/tsfulmen/foundry';
import { catalogSource, fulmenDefaultManager, resolveSignal } from '@fulmenhq/tsfulmen/signals';
import { loadIdentity } from '@fulmenhq/tsfulmen/appidentity';
import { loadConfig } from '@fulmenhq/tsfulmen/config';
// @ts-ignore - checking deep import path
import * as fulpack from '@fulmenhq/tsfulmen/crucible/fulpack';

console.log('  - Checking package version export');
assert.equal(typeof VERSION, 'string');
assert.match(VERSION, /^\\d+\\.\\d+\\.\\d+/);

console.log('  - Smoke testing FulHash');
const digest = await hash('tsfulmen');
assert.equal(digest.hex.length, 32);

console.log('  - Validating exit code catalog');
assert.ok(exitCodes.EXIT_SUCCESS === 0);
assert.equal(getExitCodeInfo(143)?.name, 'EXIT_SIGNAL_TERM');

console.log('  - Validating signal catalog and SignalManager');
assert.ok(catalogSource().ref);
assert.equal(resolveSignal('SIGTERM').id, 'term');
const manager = fulmenDefaultManager();
const readiness = manager.start();
assert.ok(readiness.subscribed.includes('term'), 'SignalManager should subscribe term');
manager.close();
await manager.wait();

console.log('  - Testing app identity loader (test injection)');
const identity = await loadIdentity({
  identity: {
    app: {
      binary_name: 'testapp',
      vendor: 'testvendor',
      env_prefix: 'TESTAPP_',
      config_name: 'testapp',
      description: 'Test application',
    },
  },
});
assert.equal(identity.app.binary_name, 'testapp');

console.log('  - Smoke testing Config module');
assert.equal(typeof loadConfig, 'function');

console.log('  - Smoke testing Crucible Fulpack export');
assert.ok(fulpack, 'Crucible fulpack module should import');

console.log('\\n✅ Smoke tests passed');
`;

  writeFileSync(testFile, testCode);
  run(`node ${testFile}`, { stdio: "inherit", cwd: tempDir });
} catch (error) {
  console.error("\n❌ Package verification failed:", (error as Error).message);
  exitCode = 1;
} finally {
  console.log("\n🧹 Cleaning up...");
  try {
    process.chdir("/");
    rmSync(tempDir, { recursive: true, force: true });
    console.log("✅ Temporary directory removed");
  } catch (cleanupError) {
    console.error("⚠️ Cleanup warning:", (cleanupError as Error).message);
  }
}

console.log("");
if (exitCode === 0) {
  console.log("✅ Package verification PASSED");
} else {
  console.log("❌ Package verification FAILED");
}

process.exit(exitCode);
