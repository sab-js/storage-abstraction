import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";
import { useBucket } from "../helpers/useBucket";
import { getFileProbe } from "../helpers/fileExists";

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] remove a file`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucketName = useBucket(sab, scenario, {
      "image1.jpg": "image1.jpg",
      "subdir/image2.jpg": "image2.jpg",
      "selected.jpg": "image1.jpg",
    });

    it("removes a file", async () => {
      assert.equal(ok(await sab.storage.removeFile(bucketName, "image1.jpg")), "ok");
      assert.equal(await getFileProbe(sab.storage).exists(bucketName, "image1.jpg"), false);
    });

    it("removes a file in a subdirectory", async () => {
      assert.equal(ok(await sab.storage.removeFile(bucketName, "subdir/image2.jpg")), "ok");
      assert.equal(await getFileProbe(sab.storage).exists(bucketName, "subdir/image2.jpg"), false);
    });

    it("doesn't fail for a file that doesn't exist", async () => {
      const value = ok(await sab.storage.removeFile(bucketName, "does-not-exist.jpg"));
      assert.equal(value, `No file 'does-not-exist.jpg' found in bucket '${bucketName}'`);
    });

    it("returns an error for a bucket that doesn't exist", async () => {
      const r = await sab.storage.removeFile(`sab-does-not-exist-${Date.now()}`, "image1.jpg");
      assert.notEqual(r.error, null);
      assert.equal(r.value, null);
    });

    it("uses the selected bucket if no bucket name is given", async () => {
      sab.storage.setSelectedBucket(bucketName);
      try {
        assert.equal(ok(await sab.storage.removeFile("selected.jpg")), "ok");
      } finally {
        sab.storage.setSelectedBucket(null);
      }
      assert.equal(await getFileProbe(sab.storage).exists(bucketName, "selected.jpg"), false);
    });
  });
}
