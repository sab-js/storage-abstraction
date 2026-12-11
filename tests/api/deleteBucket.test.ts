import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { dataPath } from "../helpers/paths";
import { ok } from "../helpers/ok";
import { getBucketProbe } from "../helpers/bucketExists";
import {
  getSuiteScenarios,
  scenarioOptions,
  uniqueBucketName,
  useScenario,
} from "../helpers/getScenarios";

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

    it("deletes a bucket that still contains files", async (t) => {
      // create bucket
      const bucketName = uniqueBucketName(scenario);
      ok(await sab.storage.createBucket(bucketName));
      // add a file
      ok(
        await sab.storage.addFileFromPath({
          bucketName,
          origPath: dataPath("image1.jpg"),
          targetPath: "image1.jpg",
        })
      );
      // delete while not empty
      ok(await sab.storage.deleteBucket(bucketName));
      assert.equal(await getBucketProbe(sab.storage).exists(bucketName), false);
    });

    it("returns a message for a bucket that doesn't exist", async (t) => {
      const bn = "sab-does-not-exist-" + Date.now();
      const r = await sab.storage.deleteBucket(bn);
      assert.equal(r.value, `No bucket '${bn}' found.`);
    });
  });
}
