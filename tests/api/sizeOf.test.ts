import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";
import { useBucket } from "../helpers/useBucket";

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] size of a file`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucketName = useBucket(sab, scenario, { "image1.jpg": "image1.jpg", "subdir/image2.jpg": "image2.jpg" });

    it("returns the size of a file in bytes", async () => {
      assert.equal(ok(await sab.storage.sizeOf(bucketName, "image1.jpg")), 32201);
    });

    it("returns an error for a file that doesn't exist", async () => {
      const r = await sab.storage.sizeOf(bucketName, "does-not-exist.jpg");
      assert.notEqual(r.error, null);
      assert.equal(r.value, null);
    });

    // see the test for a directory in fileExists.test.ts
    it("returns an error for a directory", async () => {
      const r = await sab.storage.sizeOf(bucketName, "subdir");
      assert.notEqual(r.error, null);
      assert.equal(r.value, null);
    });

    it("uses the selected bucket if no bucket name is given", async () => {
      sab.storage.setSelectedBucket(bucketName);
      try {
        assert.equal(ok(await sab.storage.sizeOf("image1.jpg")), 32201);
      } finally {
        sab.storage.setSelectedBucket(null);
      }
    });
  });
}
