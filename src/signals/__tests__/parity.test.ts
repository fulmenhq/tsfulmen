/**
 * Catalog parity tests: verify @3leaps/sysprims tables match embedded Crucible
 * signals.yaml and src/crucible/foundry/exitCodes.ts.
 */

import { describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";
import { getAssetResolver } from "../../assets/index.js";
import { ensureFoundryAssetsRegistered } from "../../foundry/embedded-assets.js";
import { exitCodeMetadata } from "../../foundry/exit-codes/index.js";
import {
  CatalogError,
  catalogSource,
  compareProfileCode,
  exitCodeInfo,
  interpretObservedExit,
  listCatalogSignals,
  mapBsdToFulmen,
  mapFulmenToBsd,
  resolveSignal,
  resolveSignalNumber,
  shellPresentation,
  shellSignalExitCode,
} from "../index.js";

interface CrucibleSignalRow {
  id: string;
  name: string;
  unix_number: number;
  exit_code?: number;
  platform_overrides?: {
    darwin?: number;
    freebsd?: number;
  };
}

describe("Sysprims Catalog Parity with Crucible SSOT", () => {
  it("reports pinned crucible process-catalog provenance", () => {
    const src = catalogSource();
    expect(src.contract).toBe("contract:process-catalog/v0");
    expect(src.ref).toBeTruthy();
    expect(src.manifest_digest).toMatch(/^sha256:/);
  });

  it("matches every signal in embedded Crucible signals.yaml", async () => {
    ensureFoundryAssetsRegistered();
    const resolver = getAssetResolver();
    const raw = await resolver.read("config/crucible-ts/library/foundry/signals.yaml");
    const doc = parseYaml(raw) as { signals: CrucibleSignalRow[] };

    const spSignals = listCatalogSignals();
    expect(spSignals.length).toBeGreaterThanOrEqual(doc.signals.length);

    for (const row of doc.signals) {
      const byId = resolveSignal(row.id);
      const byName = resolveSignal(row.name);
      expect(byId.id).toBe(row.id);
      expect(byName.id).toBe(row.id);

      const expectedShort = row.name.replace(/^SIG/, "");
      expect(byId.name.replace(/^SIG/, "")).toBe(expectedShort);
      expect(byId.numbers.linux).toBe(row.unix_number);

      if (row.platform_overrides?.darwin !== undefined) {
        expect(byId.numbers.darwin).toBe(row.platform_overrides.darwin);
      }
      if (row.platform_overrides?.freebsd !== undefined) {
        expect(byId.numbers.freebsd).toBe(row.platform_overrides.freebsd);
      }
    }
  });

  it("matches every exit code in Crucible exitCodeMetadata", () => {
    const entries = Object.values(exitCodeMetadata);
    expect(entries.length).toBeGreaterThan(0);

    for (const meta of entries) {
      const spByCode = exitCodeInfo(meta.code);
      expect(spByCode.code).toBe(meta.code);
      expect(spByCode.name).toBe(meta.name);

      const spByName = exitCodeInfo(meta.name);
      expect(spByName.code).toBe(meta.code);
    }
  });

  it("exposes cross-platform signal numbers, shell presentation, and BSD mappings", () => {
    expect(shellPresentation().offset).toBe(128);
    expect(resolveSignalNumber("linux", 15).id).toBe("term");
    expect(resolveSignalNumber("darwin", 30).id).toBe("usr1");
    expect(shellSignalExitCode("term", "linux")).toBe(143);

    const observed = interpretObservedExit("exited", 143, "linux");
    expect(observed).toBeDefined();

    const mapped = mapBsdToFulmen(64);
    expect(mapped).not.toBeNull();
    if (mapped) {
      expect(mapFulmenToBsd(mapped.code)).not.toBeNull();
    }

    const cmp = compareProfileCode(64, "fulmen", "bsd-sysexits");
    expect(cmp.equivalent).toBe(true);
    expect(cmp.left_name).toBe("EXIT_USAGE");
    expect(cmp.right_name).toBe("EX_USAGE");

    expect(() => resolveSignal("SIGNOPE")).toThrow(CatalogError);
  });
});
