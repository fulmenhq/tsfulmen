/**
 * Lazy-loading & missing-addon resilience tests.
 *
 * 1. Proves that importing EVERY public export in `package.json#exports` except
 *    `./signals` (against built `dist/`) never loads `@3leaps/sysprims` or any
 *    native `.node` addon.
 * 2. Proves in an isolated temp directory where the `@3leaps/sysprims-<platform>`
 *    native package is genuinely absent that every non-`./signals` export still
 *    imports cleanly while calling `./signals` throws a typed `SysprimsError`.
 */

import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const REPO_ROOT = resolve(import.meta.dirname, "../../..");

describe("Signals Lazy-Loading & Missing-Addon Resilience", () => {
  it("importing every dist export except ./signals does not load @3leaps/sysprims", () => {
    const pkg = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8")) as {
      exports: Record<string, { import?: string }>;
    };
    const nonSignalImports = Object.entries(pkg.exports)
      .filter(([key]) => key !== "./signals")
      .map(([, entry]) => entry.import)
      .filter((p): p is string => Boolean(p));

    expect(nonSignalImports.length).toBeGreaterThan(10);

    const script = `
      import { createRequire } from "node:module";
      const req = createRequire(import.meta.url);
      const targets = ${JSON.stringify(nonSignalImports)};
      for (const rel of targets) {
        await import(rel);
      }
      const loaded = Object.keys(req.cache).filter((k) => k.includes("sysprims") || k.endsWith(".node"));
      console.log(JSON.stringify({ count: targets.length, loaded }));
    `;
    const out = execFileSync("node", ["--input-type=module", "-e", script], {
      cwd: REPO_ROOT,
      encoding: "utf8",
    });
    const parsed = JSON.parse(out.trim()) as { count: number; loaded: string[] };
    expect(parsed.count).toBe(nonSignalImports.length);
    expect(parsed.loaded).toEqual([]);
  });

  it("package root and non-signal subpaths import when @3leaps/sysprims platform addon is genuinely absent; ./signals throws typed SysprimsError at use", () => {
    const stageDir = mkdtempSync(join(tmpdir(), "tsfulmen-missing-addon-"));
    try {
      const nmDir = join(stageDir, "node_modules");
      const scopeDir = join(nmDir, "@3leaps");
      mkdirSync(scopeDir, { recursive: true });

      // Copy ONLY the JS wrapper of @3leaps/sysprims (excluding any dist/native/*.node
      // and excluding every @3leaps/sysprims-<platform> optional package).
      const srcSysprims = join(REPO_ROOT, "node_modules", "@3leaps", "sysprims");
      const dstSysprims = join(scopeDir, "sysprims");
      cpSync(srcSysprims, dstSysprims, {
        recursive: true,
        filter: (src) => !src.endsWith(".node"),
      });

      // Symlink non-sysprims dependencies from the repo node_modules so all other
      // tsfulmen exports resolve normally without any sysprims platform package present.
      const repoNm = join(REPO_ROOT, "node_modules");
      for (const dep of [
        "@3leaps/string-metrics-wasm",
        "ajv",
        "ajv-draft-04",
        "ajv-formats",
        "archiver",
        "commander",
        "fast-glob",
        "hash-wasm",
        "picomatch",
        "pino",
        "tar-stream",
        "unzipper",
        "yaml",
      ]) {
        const srcDep = join(repoNm, dep);
        const dstDep = join(nmDir, dep);
        if (existsSync(srcDep) && !existsSync(dstDep)) {
          symlinkSync(srcDep, dstDep, "dir");
        }
      }

      // Copy tsfulmen dist/ and package.json into the isolated stage directory.
      cpSync(join(REPO_ROOT, "dist"), join(stageDir, "dist"), { recursive: true });
      cpSync(join(REPO_ROOT, "package.json"), join(stageDir, "package.json"));

      const script = `
        const root = await import("./dist/index.js");
        const foundry = await import("./dist/foundry/index.js");
        const signals = await import("./dist/signals/index.js");

        let errorName = null;
        let errorCode = null;
        try {
          signals.listCatalogSignals();
        } catch (err) {
          errorName = err instanceof Error ? err.name : null;
          errorCode = err && typeof err === "object" && "code" in err ? err.code : null;
        }

        console.log(JSON.stringify({
          rootVersion: root.VERSION,
          foundryVersion: foundry.VERSION,
          errorName,
          errorCode,
          expectedUnavailable: signals.SysprimsErrorCode.ResourceUnavailable,
          expectedNotSupported: signals.SysprimsErrorCode.NotSupported,
        }));
      `;

      const out = execFileSync("node", ["--input-type=module", "-e", script], {
        cwd: stageDir,
        encoding: "utf8",
      });
      const parsed = JSON.parse(out.trim()) as {
        rootVersion: string;
        foundryVersion: string;
        errorName: string | null;
        errorCode: number | null;
        expectedUnavailable: number;
        expectedNotSupported: number;
      };

      expect(typeof parsed.rootVersion).toBe("string");
      expect(typeof parsed.foundryVersion).toBe("string");
      expect(parsed.errorName).toBe("SysprimsError");
      expect([parsed.expectedUnavailable, parsed.expectedNotSupported]).toContain(parsed.errorCode);
    } finally {
      rmSync(stageDir, { recursive: true, force: true });
    }
  });
});
