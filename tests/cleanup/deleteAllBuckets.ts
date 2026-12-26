// Not part of the test suite: deletes the buckets that tests leave behind when they fail,
// i.e. all buckets whose name starts with "sab-test-<provider>-". Uses the credentials of the
// default scenario of each provider. Select the providers to clean up with TEST_PROVIDERS, e.g.:
//
//   TEST_PROVIDERS=r2 npm run test-cleanup
//
// Don't run this while tests are running against the same account: it deletes their buckets.

import { suite, test } from "node:test";
import assert from "node:assert/strict";
import { Provider } from "../../src/types/general";
import { ok } from "../helpers/ok";
import { waitABit } from "../helpers/waitABit";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";

const allProviders = [...new Set(Object.values(Provider))];

for (const scenario of getSuiteScenarios()) {
  const { provider } = scenario;
  // b2 and b2-s3 (and minio and minio-s3) use the same account, but "sab-test-b2-" is also the
  // start of "sab-test-b2-s3-"; skip the buckets of the provider with the longer name
  const prefix = `sab-test-${provider}-`;
  const otherPrefixes = allProviders
    .filter((p) => p !== provider && p.startsWith(provider))
    .map((p) => `sab-test-${p}-`);

  suite(`[${scenario.id}] delete all buckets`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const delay = 0;

    test("delete buckets one by one", async (t) => {
      const buckets = ok(await sab.storage.listBuckets());
      for (const b of buckets) {
        if (!b.startsWith(prefix) || otherPrefixes.some((p) => b.startsWith(p))) {
          continue;
        }
        t.diagnostic(`deleting bucket ${b}`);
        const r = await sab.storage.deleteBucket(b);
        assert.equal(r.error, null);
        if (delay > 0) {
          await waitABit(delay);
        }
      }
    });
  });
}
