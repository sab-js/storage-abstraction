import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";
import { useBucket } from "../helpers/useBucket";

const byName = (a: [string, number], b: [string, number]) => a[0].localeCompare(b[0]);

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] list files`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucketName = useBucket(sab, scenario, {
      "image1.jpg": "image1.jpg",
      "subdir/image2.jpg": "image2.jpg",
      "with space.jpg": "with space.jpg",
    });
    const emptyBucketName = useBucket(sab, scenario);

    it("lists all files with their size", async () => {
      const files = ok(await sab.storage.listFiles(bucketName));
      assert.deepEqual([...files].sort(byName), [
        ["image1.jpg", 32201],
        ["subdir/image2.jpg", 42908],
        ["with space.jpg", 42908],
      ]);
    });

    it("lists at most numFiles files", async () => {
      const files = ok(await sab.storage.listFiles(bucketName, 2));
      assert.equal(files.length, 2);
    });

    it("returns an empty list for an empty bucket", async () => {
      assert.deepEqual(ok(await sab.storage.listFiles(emptyBucketName)), []);
    });

    it("returns an error for a bucket that doesn't exist", async () => {
      const r = await sab.storage.listFiles(`sab-does-not-exist-${Date.now()}`);
      assert.notEqual(r.error, null);
      assert.equal(r.value, null);
    });

    it("uses the selected bucket if no bucket name is given", async () => {
      sab.storage.setSelectedBucket(bucketName);
      try {
        assert.equal(ok(await sab.storage.listFiles()).length, 3);
      } finally {
        sab.storage.setSelectedBucket(null);
      }
    });
  });
}
