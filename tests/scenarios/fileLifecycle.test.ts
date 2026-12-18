import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import {
  getSuiteScenarios,
  scenarioOptions,
  uniqueBucketName,
  useScenario,
} from "../helpers/getScenarios";
import { streamToBuffer } from "../helpers/streamToBuffer";
import { getBucketProbe } from "../helpers/bucketExists";

// a file from start to end: add, read back, overwrite, list, remove, delete the bucket
for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] scenario: the life of a file`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucketName = uniqueBucketName(scenario);
    const fileName = "notes/today.txt";
    const read = async () =>
      (
        await streamToBuffer(ok(await sab.storage.getFileAsStream(bucketName, fileName)))
      ).toString();

    after(async () => {
      await sab.storage.deleteBucket(bucketName);
    });

    it("creates a bucket", async () => {
      ok(await sab.storage.createBucket(bucketName));
    });

    it("adds a file and reads it back", async () => {
      ok(
        await sab.storage.addFileFromBuffer({
          bucketName,
          buffer: Buffer.from("hello"),
          targetPath: fileName,
        })
      );
      assert.equal(await read(), "hello");
      assert.equal(ok(await sab.storage.sizeOf(bucketName, fileName)), 5);
    });

    it("overwrites the file and reads the new content", async () => {
      ok(
        await sab.storage.addFileFromBuffer({
          bucketName,
          buffer: Buffer.from("hello world"),
          targetPath: fileName,
        })
      );
      assert.equal(await read(), "hello world");
      assert.deepEqual(ok(await sab.storage.listFiles(bucketName)), [[fileName, 11]]);
    });

    it("removes the file", async () => {
      ok(await sab.storage.removeFile(bucketName, fileName));
      assert.equal(ok(await sab.storage.fileExists(bucketName, fileName)), false);
      assert.deepEqual(ok(await sab.storage.listFiles(bucketName)), []);
    });

    it("deletes the bucket", async () => {
      ok(await sab.storage.deleteBucket(bucketName));
      assert.equal(await getBucketProbe(sab.storage).exists(bucketName), false);
    });
  });
}
