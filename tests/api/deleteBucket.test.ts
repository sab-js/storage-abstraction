import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Storage } from "../../src/Storage";
import { uniqueBucketName } from "../helpers/uniqueBucketName";
import { dataPath } from "../helpers/paths";
import { getConfig } from "../helpers/config";
import { ok } from "../helpers/ok";
import { getBucketProbe } from "../helpers/bucketExists";
import { getProviders } from "../helpers/providerList";

const providers = getProviders();

for (const provider of providers) {
  describe(`[${provider}] delete a bucket`, () => {
    const storage = new Storage(getConfig(provider));

    it("deletes an existing bucket", async () => {
      const bucketName = uniqueBucketName(provider);
      ok(await storage.createBucket(bucketName));
      assert.equal(await getBucketProbe(storage).exists(bucketName), true);
      ok(await storage.deleteBucket(bucketName));
      assert.equal(await getBucketProbe(storage).exists(bucketName), false);
    });

    it("deletes a bucket that still contains files", async (t) => {
      // create bucket
      const bucketName = uniqueBucketName(provider);
      ok(await storage.createBucket(bucketName));
      // add a file
      ok(
        await storage.addFileFromPath({
          bucketName,
          origPath: dataPath("image1.jpg"),
          targetPath: "image1.jpg",
        })
      );
      // delete while not empty
      ok(await storage.deleteBucket(bucketName));
      assert.equal(await getBucketProbe(storage).exists(bucketName), false);
    });

    it("returns a message for a bucket that doesn't exist", async (t) => {
      const bn = "sab-does-not-exist-" + Date.now();
      const r = await storage.deleteBucket(bn);
      assert.equal(r.value, `No bucket '${bn}' found.`);
    });
  });
}
