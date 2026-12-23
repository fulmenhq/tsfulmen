/**
 * Prometheus exporter lifecycle integration
 *
 * Helpers for integrating PrometheusExporter with TSFulmen lifecycle management,
 * particularly signal handling for graceful shutdown.
 */

import type { SignalManager } from "../../signals/index.js";
import type { PrometheusExporter } from "./exporter.js";

/**
 * Register Prometheus exporter shutdown hook on a `SignalManager`.
 *
 * Stops the background refresh loop and performs a final refresh when the
 * manager receives a shutdown signal (`SIGTERM` or `SIGINT`).
 *
 * @param exporter - PrometheusExporter instance to manage
 * @param manager - SignalManager instance from `@fulmenhq/tsfulmen/signals`
 */
export async function registerPrometheusShutdown(
  exporter: PrometheusExporter,
  manager: SignalManager,
): Promise<void> {
  manager.onShutdown(async () => {
    await exporter.stopRefresh();
  });
}
