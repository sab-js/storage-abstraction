import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";
import { useBucket } from "../helpers/useBucket";

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] check if a file exists`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucketName = useBucket(sab, scenario, { "image1.jpg": "image1.jpg", "subdir/image2.jpg": "image2.jpg" });

    it("returns true for an existing file", async () => {
      assert.equal(ok(await sab.storage.fileExists(bucketName, "image1.jpg")), true);
    });

    it("returns true for an existing file in a subdirectory", async () => {
      assert.equal(ok(await sab.storage.fileExists(bucketName, "subdir/image2.jpg")), true);
    });

    // a directory is a real object on a local filesystem and on Azure with a hierarchical
    // namespace; elsewhere it doesn't exist
    it("returns false for a directory", async () => {
      assert.equal(ok(await sab.storage.fileExists(bucketName, "subdir")), false);
    });

    it("returns false for a file that doesn't exist", async () => {
      assert.equal(ok(await sab.storage.fileExists(bucketName, "does-not-exist.jpg")), false);
    });

    it("uses the selected bucket if no bucket name is given", async () => {
      sab.storage.setSelectedBucket(bucketName);
      try {
        assert.equal(ok(await sab.storage.fileExists("image1.jpg")), true);
      } finally {
        sab.storage.setSelectedBucket(null);
      }
    });
  });
}
