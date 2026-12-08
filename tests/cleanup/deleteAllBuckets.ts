// Not part of the test suite: deletes the buckets that tests leave behind when they fail,
// i.e. all buckets whose name starts with "sab-test-<provider>". Select the providers to
// clean up with TEST_PROVIDERS, e.g.:
//
//   TEST_PROVIDERS=r2 npm run test-cleanup
//
// Don't run this while tests are running against the same account: it deletes their buckets.

import { suite, test } from "node:test";
import assert from "node:assert/strict";
import { Storage } from "../../src/Storage";
import { getConfig } from "../helpers/config";
import { Provider } from "../../src/types/general";
import { ok } from "../helpers/ok";
import { waitABit } from "../helpers/waitABit";
import { getProviders } from "../helpers/providerList";

const providers = getProviders();

for (const provider of providers) {
  suite(`[${provider}] delete all buckets`, async () => {
    const storage = new Storage(getConfig(provider));
    const delay = 0;

    test("delete buckets one by one", async (t) => {
      const buckets = ok(await storage.listBuckets());
      for (let i = 0; i < buckets.length; i++) {
        const b = buckets[i];
        if (storage.getProvider() === Provider.B2 && b.indexOf("b2-snapshots") !== -1) {
          continue;
        } else if (b.indexOf(`sab-test-${provider}`) === 0) {
          const r = await storage.deleteBucket(b);
          t.diagnostic(`deleting bucket ${b}`);
          assert.equal(r.error, null);
        }
        if (delay > 0) {
          await waitABit(delay);
        }
      }
    });
  });
}
