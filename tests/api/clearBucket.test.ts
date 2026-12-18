import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";
import { useBucket } from "../helpers/useBucket";
import { getBucketProbe } from "../helpers/bucketExists";

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] clear a bucket`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucketName = useBucket(sab, scenario, {
      "image1.jpg": "image1.jpg",
      "subdir/image2.jpg": "image2.jpg",
    });

    it("removes all files and keeps the bucket", async () => {
      assert.equal(ok(await sab.storage.clearBucket(bucketName)), "ok");
      assert.deepEqual(ok(await sab.storage.listFiles(bucketName)), []);
      assert.equal(await getBucketProbe(sab.storage).exists(bucketName), true);
    });

    it("doesn't fail for an empty bucket", async () => {
      assert.equal(ok(await sab.storage.clearBucket(bucketName)), "ok");
    });
  });
}
