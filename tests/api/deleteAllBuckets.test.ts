import { suite, test } from "node:test";
import assert from "node:assert/strict";
import { Storage } from "../../src/Storage";
import { getConfig } from "../helpers/config";
import { Provider } from "../../src/types/general";
import { ok } from "../helpers/ok";
import { waitABit } from "../helpers/waitABit";

const provider = Provider.B2;

suite("delete all buckets", async () => {
  const storage = new Storage(getConfig(provider));
  const delay = 0;

  test("delete buckets one by one", async (t) => {
    const buckets = ok(await storage.listBuckets());
    for (let i = 0; i < buckets.length; i++) {
      const b = buckets[i];
      if (storage.getProvider() === Provider.B2 && b.indexOf("b2-snapshots") !== -1) {
        continue;
      } else {
        const r = await storage.deleteBucket(b);
        t.log(`deleting bucket ${b}`);
        assert.equal(r.error, null);
      }
      if (delay > 0) {
        await waitABit(delay);
      }
    }
  });
});
