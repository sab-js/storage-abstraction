import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { dataPath } from "../helpers/paths";
import { ok } from "../helpers/ok";
import { getBucketProbe } from "../helpers/bucketExists";
import { getSuiteScenarios, scenarioOptions, uniqueBucketName, useScenario } from "../helpers/getScenarios";

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] delete a bucket`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);

    it("deletes an existing bucket", async () => {
      const bucketName = uniqueBucketName(scenario);
      ok(await sab.storage.createBucket(bucketName));
      assert.equal(await getBucketProbe(sab.storage).exists(bucketName), true);
      ok(await sab.storage.deleteBucket(bucketName));
      assert.equal(await getBucketProbe(sab.storage).exists(bucketName), false);
    });

    it("deletes a bucket that still contains files", async () => {
      const bucketName = uniqueBucketName(scenario);
      ok(await sab.storage.createBucket(bucketName));
      ok(await sab.storage.addFileFromPath({ bucketName, origPath: dataPath("image1.jpg"), targetPath: "image1.jpg" }));
      ok(await sab.storage.deleteBucket(bucketName));
      assert.equal(await getBucketProbe(sab.storage).exists(bucketName), false);
    });

    // In a bucket with versioning, like every Backblaze B2 bucket, removing a file mostly only
    // adds a delete marker; deleteBucket must remove those too, or the service refuses to delete
    // the bucket because it isn't empty
    it("deletes a bucket from which a file was removed", async () => {
      const bucketName = uniqueBucketName(scenario);
      ok(await sab.storage.createBucket(bucketName));
      ok(await sab.storage.addFileFromBuffer({ bucketName, buffer: Buffer.from("hello"), targetPath: "removed.txt" }));
      ok(await sab.storage.removeFile(bucketName, "removed.txt"));
      ok(await sab.storage.deleteBucket(bucketName));
      assert.equal(await getBucketProbe(sab.storage).exists(bucketName), false);
    });

    it("returns a message for a bucket that doesn't exist", async () => {
      const bn = "sab-does-not-exist-" + Date.now();
      const r = await sab.storage.deleteBucket(bn);
      assert.equal(r.value, `No bucket '${bn}' found.`);
    });

    it("returns a message if the selected bucket doesn't exist", async () => {
      const bn = "sab-does-not-exist-" + Date.now();
      sab.storage.setSelectedBucket(bn);
      try {
        const r = await sab.storage.deleteBucket();
        assert.equal(r.error, null);
        assert.equal(r.value, `No bucket '${bn}' found.`);
      } finally {
        sab.storage.setSelectedBucket(null);
      }
    });

    it("deletes the selected bucket and sets the selected bucket to null", async () => {
      const bucketName = uniqueBucketName(scenario);
      ok(await sab.storage.createBucket(bucketName));
      sab.storage.setSelectedBucket(bucketName);
      try {
        ok(await sab.storage.deleteBucket());
        assert.equal(sab.storage.getSelectedBucket(), null);
      } finally {
        sab.storage.setSelectedBucket(null);
      }
      assert.equal(await getBucketProbe(sab.storage).exists(bucketName), false);
    });
  });
}
