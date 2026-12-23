#!/usr/bin/env bun
/**
 * Verify Signals & Exit-Code Parity Script
 *
 * Validates that @3leaps/sysprims catalog tables (re-exported via src/signals)
 * match the embedded Crucible SSOT signals.yaml and exit-code tables.
 */

import { parse as parseYaml } from "yaml";
import { getAssetResolver } from "../src/assets/index.js";
import { ensureFoundryAssetsRegistered } from "../src/foundry/embedded-assets.js";
import { exitCodeMetadata, exitCodes } from "../src/foundry/exit-codes/index.js";
import {
  catalogSource,
  exitCodeInfo,
  listCatalogSignals,
  resolveSignal,
} from "../src/signals/index.js";

interface CrucibleSignalRow {
  id: string;
  name: string;
  unix_number: number;
}

async function main() {
  console.log("Verifying sysprims signals & exit-code catalog parity...\n");

  try {
    ensureFoundryAssetsRegistered();
    const resolver = getAssetResolver();
    const yamlText = await resolver.read("config/crucible-ts/library/foundry/signals.yaml");
    const crucibleCatalog = parseYaml(yamlText) as { signals: CrucibleSignalRow[] };

    const source = catalogSource();
    const sysprimsSignals = listCatalogSignals();
    console.log(`✓ sysprims catalog source: ${source.contract} (${source.ref})`);
    console.log(`✓ sysprims signals loaded: ${sysprimsSignals.length}`);

    for (const row of crucibleCatalog.signals) {
      const resolved = resolveSignal(row.id);
      const expectedName = row.name.replace(/^SIG/, "");
      const resolvedShort = resolved.name.replace(/^SIG/, "");
      if (resolved.id !== row.id || resolvedShort !== expectedName) {
        console.error(
          `❌ Signal mismatch for ${row.id}: expected ${row.name}, got ${resolved.id}/${resolved.name}`,
        );
        process.exit(exitCodes.EXIT_DATA_INVALID);
      }
    }
    console.log(`✓ All ${crucibleCatalog.signals.length} Crucible signals match sysprims catalog`);

    const metadataEntries = Object.values(exitCodeMetadata);
    for (const meta of metadataEntries) {
      const sp = exitCodeInfo(meta.code);
      if (sp.code !== meta.code || sp.name !== meta.name) {
        console.error(
          `❌ Exit code mismatch for ${meta.code}: expected ${meta.name}, got ${sp.name}`,
        );
        process.exit(exitCodes.EXIT_DATA_INVALID);
      }
    }
    console.log(`✓ All ${metadataEntries.length} Crucible exit codes match sysprims catalog`);

    console.log("\n✅ Signal and exit-code catalog parity check passed");
    process.exit(exitCodes.EXIT_SUCCESS);
  } catch (error) {
    console.error("Error verifying signals parity:", (error as Error).message);
    process.exit(exitCodes.EXIT_FAILURE);
  }
}

main();
