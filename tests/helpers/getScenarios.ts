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
//
// A scenario needs the env vars in its `requires` (the credentials):
// - loose mode (default): a scenario whose env vars are missing is skipped, so you can run the
//   tests with the credentials you have; the skip message lists the missing env vars
// - strict mode (TEST_STRICT=true, used in CI): a selected scenario whose env vars are missing
//   fails, so a missing or misspelled secret doesn't go unnoticed
// The scenario azure:az-login is only part of the scenarios if AZURE_CLI_LOGGED_IN is "true",
// see scenarios.ts.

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
        const hint =
          id === "azure:az-login" ? " (set AZURE_CLI_LOGGED_IN=true after `az login`)" : "";
        throw new Error(
          `TEST_PROVIDERS: no ${target} scenario "${id}"${hint}; available: ${available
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

const strict = env.TEST_STRICT === "true";

// null if the env vars of the scenario are set, otherwise a description of what is missing,
// e.g. "AZURE_STORAGE_CONNECTION_STRING, or AZURE_STORAGE_ACCOUNT_NAME and AZURE_STORAGE_ACCOUNT_KEY"
function missingEnv(scenario: ConfigScenario): string | null {
  const missing = alternatives(scenario.requires ?? []).map((keys) =>
    keys.filter((key) => !env[key])
  );
  if (missing.some((keys) => keys.length === 0)) {
    return null;
  }
  return missing.map((keys) => keys.join(" and ")).join(", or ");
}

// `requires` is a list of env var names, or a list of such lists of which one is enough; this
// returns the latter form
function alternatives(keys: Array<string> | Array<Array<string>>): Array<Array<string>> {
  if (keys.length === 0) {
    // no requirements: one alternative without env vars, which is always complete
    return [[]];
  }
  return (Array.isArray(keys[0]) ? keys : [keys]) as Array<Array<string>>;
}

/**
 * Options for the describe() of a scenario: in loose mode a scenario whose env vars are
 * missing is skipped, in strict mode it fails (in useScenario).
 */
export function scenarioOptions(scenario: ConfigScenario): { skip?: string; todo?: string } {
  const missing = missingEnv(scenario);
  if (missing !== null && !strict) {
    return { skip: `missing env vars: ${missing}` };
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
    // only in strict mode, in loose mode scenarioOptions() skips the scenario
    const missing = missingEnv(scenario);
    if (missing !== null) {
      throw new Error(`scenario "${scenario.id}" needs these env vars: ${missing}`);
    }
    applyAmbientEnv(scenario);
    applyScenarioEnv(scenario);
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

// the env vars that the current scenario has set with scenarioEnv
let scenarioEnvKeys: Array<string> = [];

// sets the scenarioEnv of the scenario, after restoring the values that the previous scenario
// changed
function applyScenarioEnv(scenario: ConfigScenario) {
  for (const key of scenarioEnvKeys) {
    if (typeof env[key] === "undefined") {
      delete process.env[key];
    } else {
      process.env[key] = env[key];
    }
  }
  const values = scenario.scenarioEnv?.() ?? {};
  for (const [key, value] of Object.entries(values)) {
    process.env[key] = value;
  }
  scenarioEnvKeys = Object.keys(values);
}
