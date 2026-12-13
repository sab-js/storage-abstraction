// Selects the config scenarios (see scenarios.ts) a test run uses, and sets them up.
//
// SAB_EMULATORS=true selects the scenarios for the emulators, otherwise the scenarios for the
// real services are used; local scenarios are used in both cases.
//
// TEST_PROVIDERS is a comma separated list of providers and/or scenario ids, e.g.
//
//   TEST_PROVIDERS="aws,r2"               two providers
//   TEST_PROVIDERS="azure:sas-token,gs"   one scenario of azure, and gs
//
// Without TEST_PROVIDERS all providers are selected.
//
// - getSuiteScenarios(): for the functional tests; per selected provider its default scenario,
//   or the scenario(s) that are explicitly selected by id
// - getExtraScenarios(): for tests/api/configScenarios.test.ts; the other scenarios (the other
//   ways to log in) of the selected providers, or the ones that are explicitly selected by id.
//   Default scenarios are left out, the functional tests already run them.

import assert from "node:assert/strict";
import { before } from "node:test";
import { Storage } from "../../src/Storage";
import { resolveProvider } from "../../src/adapters";
import { AMBIENT_ENV, ConfigScenario, env, scenarios } from "./scenarios";

export type { ConfigScenario } from "./scenarios";

// remove the credentials the SDKs would otherwise pick up by themselves, see scenarios.ts
applyAmbientEnv();

const target = process.env.SAB_EMULATORS === "true" ? "emulator" : "real";
const available = scenarios.filter((s) => s.target === "any" || s.target === target);

type Selection = Array<{ provider: string; id: string | null }>;

function getSelection(): Selection | null {
  if (!process.env.TEST_PROVIDERS) {
    return null;
  }
  return process.env.TEST_PROVIDERS.split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "")
    .map((entry) => {
      const [p, method] = entry.split(":");
      const provider = resolveProvider(p);
      if (!available.some((s) => s.provider === provider)) {
        throw new Error(
          `TEST_PROVIDERS: no ${target} scenarios for provider "${provider}"; available: ${listProviders()}`
        );
      }
      if (typeof method === "undefined") {
        return { provider, id: null };
      }
      const id = `${provider}:${method}`;
      if (!available.some((s) => s.id === id)) {
        throw new Error(
          `TEST_PROVIDERS: no ${target} scenario "${id}"; available: ${available
            .filter((s) => s.provider === provider)
            .map((s) => s.id)
            .join(", ")}`
        );
      }
      return { provider, id };
    });
}

function listProviders(): string {
  return [...new Set(available.map((s) => s.provider))].join(", ");
}

function select(byProvider: (provider: string) => Array<ConfigScenario>): Array<ConfigScenario> {
  const selection: Selection =
    getSelection() ??
    [...new Set(available.map((s) => s.provider))].map((provider) => ({ provider, id: null }));
  const result = selection.flatMap(({ provider, id }) =>
    id === null ? byProvider(provider) : available.filter((s) => s.id === id)
  );
  return [...new Set(result)];
}

export function getSuiteScenarios(): Array<ConfigScenario> {
  return select((provider) => available.filter((s) => s.provider === provider && s.default));
}

export function getExtraScenarios(): Array<ConfigScenario> {
  return select((provider) => available.filter((s) => s.provider === provider)).filter(
    (s) => !s.default
  );
}

function missingEnv(scenario: ConfigScenario): Array<string> {
  return (scenario.requires ?? []).filter((key) => !env[key]);
}

/**
 * Options for the describe() of a scenario: a scenario that misses env vars is skipped, unless
 * it is the default scenario of its provider; then it fails so that a missing secret in CI
 * doesn't go unnoticed.
 */
export function scenarioOptions(scenario: ConfigScenario): { skip?: string; todo?: string } {
  const missing = missingEnv(scenario);
  if (missing.length > 0 && !scenario.default) {
    return { skip: `missing env vars: ${missing.join(", ")}` };
  }
  return scenario.todo ? { todo: scenario.todo } : {};
}

/**
 * Call this inside the describe() of a scenario: creates the Storage instance in a before()
 * hook, after setting the ambient env vars of the scenario. Use the `storage` property of the
 * returned object inside hooks and tests.
 */
export function useScenario(scenario: ConfigScenario): { readonly storage: Storage } {
  let storage: Storage | null = null;
  before(() => {
    const missing = missingEnv(scenario);
    if (missing.length > 0) {
      throw new Error(`scenario "${scenario.id}" needs these env vars: ${missing.join(", ")}`);
    }
    applyAmbientEnv(scenario);
    storage = new Storage(scenario.config());
    assert.equal(storage.configError, null);
  });
  return {
    get storage(): Storage {
      if (storage === null) {
        throw new Error(`useScenario: storage for "${scenario.id}" is used before it is created`);
      }
      return storage;
    },
  };
}

/**
 * Bucket name that is unique per run and that shows which scenario created it, e.g.
 * "sab-test-azure-sas-token-mf3k2x1a-4kq9"; tests/cleanup/deleteAllBuckets.ts relies on
 * the "sab-test-<provider>-" prefix.
 */
export function uniqueBucketName(scenario: ConfigScenario): string {
  const random = Math.random().toString(36).substring(2, 6);
  return `sab-test-${scenario.id.replace(":", "-")}-${Date.now().toString(36)}-${random}`;
}

// sets the ambient env vars that the scenario lists, removes all others
// Runs once per scenario (in its before() hook), so every scenario starts from the same state,
// whichever scenario ran before it in the same test file.
function applyAmbientEnv(scenario?: ConfigScenario) {
  for (const key of AMBIENT_ENV) {
    if (scenario?.ambientEnv?.includes(key) && typeof env[key] !== "undefined") {
      process.env[key] = env[key];
    } else {
      delete process.env[key];
    }
  }
}
