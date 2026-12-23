/**
 * Shared sysprims SignalManagerReducer conformance vector replay.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  SignalManagerError,
  type SignalManagerEvent,
  type SignalManagerPolicy,
  SignalManagerReducer,
} from "../index.js";

interface VectorStep {
  event: SignalManagerEvent;
  effects?: unknown[];
  error?: string;
}

interface ReducerVector {
  id: string;
  notes?: string;
  policy: SignalManagerPolicy;
  steps: VectorStep[];
  final_phase: string;
}

const here = dirname(fileURLToPath(import.meta.url));
const vectorsPath = join(here, "fixtures", "reducer.vectors.json");

describe("SignalManagerReducer Conformance Corpus", () => {
  const suite = JSON.parse(readFileSync(vectorsPath, "utf8")) as {
    suite: string;
    version: number;
    vectors: ReducerVector[];
  };

  it("loads a non-empty shared conformance corpus", () => {
    expect(suite.suite).toBe("signal-manager-reducer");
    expect(suite.vectors.length).toBeGreaterThan(0);
  });

  for (const vec of suite.vectors) {
    it(`replays vector: ${vec.id}`, () => {
      const reducer = new SignalManagerReducer(vec.policy);

      for (let i = 0; i < vec.steps.length; i++) {
        const step = vec.steps[i];
        if (step.error !== undefined) {
          const before = reducer.state();
          let caught: unknown;
          try {
            reducer.step(step.event);
          } catch (err) {
            caught = err;
          }
          expect(caught).toBeInstanceOf(SignalManagerError);
          expect((caught as SignalManagerError).reasonCode).toBe(step.error);
          expect(reducer.state()).toEqual(before);
        } else {
          const result = reducer.step(step.event);
          expect(result.effects).toEqual(step.effects);
        }
      }

      expect(reducer.state().phase).toBe(vec.final_phase);
    });
  }
});
