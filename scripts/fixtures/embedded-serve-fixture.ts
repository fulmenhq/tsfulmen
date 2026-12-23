/**
 * Compiled-binary SERVE proof fixture. NOT shipped.
 *
 * Exercises the standalone-`serve` lifecycle inside a `bun build --compile`
 * single-file binary run from an isolated cwd with no asset tree or
 * `node_modules` on disk:
 *   1. Native `@3leaps/sysprims` catalog lookup (`listCatalogSignals`, `resolveSignal`)
 *      through `src/signals/index.ts`.
 *   2. Construct, start, and tear down `fulmenDefaultManager()` (`SignalManager`).
 *   3. Bind Prometheus metrics HTTP server, wire `registerPrometheusShutdown`, and stop.
 */

import {
  fulmenDefaultManager,
  listCatalogSignals,
  resolveSignal,
} from "../../src/signals/index.js";
import { metrics } from "../../src/telemetry/index.js";
import {
  PrometheusExporter,
  registerPrometheusShutdown,
  startMetricsServer,
  stopMetricsServer,
} from "../../src/telemetry/prometheus/index.js";

async function main(): Promise<void> {
  // 1. Signals catalog lookup via sysprims native addon.
  const signals = listCatalogSignals();
  if (!signals.length) {
    throw new Error("sysprims signals catalog empty");
  }
  const term = resolveSignal("SIGTERM");
  if (term.id !== "term") {
    throw new Error(`unexpected SIGTERM id: ${term.id}`);
  }

  // 2. Bind the metrics HTTP server on an ephemeral port.
  const exporter = new PrometheusExporter({
    registry: metrics,
    namespace: "t6",
    subsystem: "serve",
  });
  const server = await startMetricsServer(exporter, {
    host: "127.0.0.1",
    port: 0,
    path: "/metrics",
  });
  const addr = server.address();
  const port = addr && typeof addr === "object" ? addr.port : 0;

  // 3. Construct, wire, start, and tear down sysprims SignalManager.
  const signalManager = fulmenDefaultManager();
  await registerPrometheusShutdown(exporter, signalManager);
  signalManager.onShutdown(async () => {
    await stopMetricsServer(server, 5000, exporter);
  });
  const readiness = signalManager.start();
  if (readiness.subscribed.length === 0) {
    throw new Error("SignalManager subscribed 0 signals");
  }
  signalManager.close();
  await signalManager.wait();

  // 4. Shut down cleanly.
  await stopMetricsServer(server, 5000, exporter);

  console.log(
    `SERVE_OK=${port > 0} port=${port} signals=${signals.length} subscribed=${readiness.subscribed.length}`,
  );
}

main().catch((error) => {
  console.log(`SERVE_OK=false err=${(error as Error).message}`);
  process.exit(1);
});
