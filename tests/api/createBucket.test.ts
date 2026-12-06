import { suite, test, after } from "node:test";
import assert from "node:assert/strict";
import { Storage } from "../../src/Storage";
import { uniqueBucketName } from "../helpers/uniqueBucketName";
import { getConfig } from "../helpers/config";
import { getBucketProbe } from "../helpers/bucketExists";
import { getProviders } from "../helpers/providerList";

const providers = getProviders();

for (const provider of providers) {
  suite(`[${provider}] create a new bucket`, () => {
    const storage = new Storage(getConfig(provider));
    const bucket = uniqueBucketName(provider);

    after(async (t) => {
      const r = await storage.deleteBucket(bucket);
      assert.equal(r.error, null);
      assert.equal(await getBucketProbe(storage).exists(bucket), false);
    });

    test("create bucket", async (t) => {
      const r = await storage.createBucket(bucket);
      assert.equal(r.error, null);
      assert.equal(await getBucketProbe(storage).exists(bucket), true);
    });
  });
}
