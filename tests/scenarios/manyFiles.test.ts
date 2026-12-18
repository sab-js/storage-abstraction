import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import {
  getSuiteScenarios,
  scenarioOptions,
  uniqueBucketName,
  useScenario,
} from "../helpers/getScenarios";

const count = 25;

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] scenario: a bucket with many files`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucketName = uniqueBucketName(scenario);

    before(async () => {
      ok(await sab.storage.createBucket(bucketName));
    });

    after(async () => {
      await sab.storage.deleteBucket(bucketName);
    });

    it(`adds ${count} files`, async () => {
      for (let i = 0; i < count; i++) {
        const targetPath = `files/file-${String(i).padStart(2, "0")}.txt`;
        ok(
          await sab.storage.addFileFromBuffer({
            bucketName,
            buffer: Buffer.from(`${i}`),
            targetPath,
          })
        );
      }
    });

    it("lists all files", async () => {
      assert.equal(ok(await sab.storage.listFiles(bucketName)).length, count);
    });

    it("lists only the first 10 files with numFiles", async () => {
      assert.equal(ok(await sab.storage.listFiles(bucketName, 10)).length, 10);
    });

    it("removes all files with clearBucket", async () => {
      ok(await sab.storage.clearBucket(bucketName));
      assert.deepEqual(ok(await sab.storage.listFiles(bucketName)), []);
    });
  });
}
