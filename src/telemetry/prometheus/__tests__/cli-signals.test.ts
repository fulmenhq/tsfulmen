/**
 * Real subprocess tests for `tsfulmen-prometheus serve` signal handling.
 *
 * Verifies that SIGHUP, SIGINT, and SIGTERM all terminate the server promptly
 * (SIGHUP is intentionally left unsubscribed so closing a terminal ends the
 * server; SIGINT and SIGTERM trigger graceful shutdown).
 */

import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const REPO_ROOT = resolve(import.meta.dirname, "../../../..");
const CLI_PATH = resolve(REPO_ROOT, "dist/bin/prometheus-cli.js");

function runServeAndSignal(
  signal: NodeJS.Signals,
): Promise<{ code: number | null; signal: NodeJS.Signals | null }> {
  return new Promise((resolveResult, reject) => {
    const child = spawn("node", [CLI_PATH, "serve", "--host", "127.0.0.1", "--port", "0"], {
      cwd: REPO_ROOT,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let sent = false;
    let output = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(
        new Error(`tsfulmen-prometheus serve did not exit after ${signal}; output:\n${output}`),
      );
    }, 5_000);

    const checkReady = (chunk: Buffer) => {
      output += chunk.toString("utf8");
      if (!sent && output.includes("Starting Prometheus metrics server")) {
        sent = true;
        child.kill(signal);
      }
    };

    child.stdout.on("data", checkReady);
    child.stderr.on("data", checkReady);

    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });

    child.on("exit", (code, exitSignal) => {
      clearTimeout(timer);
      resolveResult({ code, signal: exitSignal });
    });
  });
}

describe.skipIf(process.platform === "win32")(
  "tsfulmen-prometheus serve signal termination",
  () => {
    it("terminates promptly on SIGHUP", async () => {
      const res = await runServeAndSignal("SIGHUP");
      expect(res.signal).toBe("SIGHUP");
    });

    it("exits cleanly on SIGINT", async () => {
      const res = await runServeAndSignal("SIGINT");
      expect(res.code).toBe(0);
    });

    it("exits cleanly on SIGTERM", async () => {
      const res = await runServeAndSignal("SIGTERM");
      expect(res.code).toBe(0);
    });
  },
);
