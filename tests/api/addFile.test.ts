import fs from "fs";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { dataPath } from "../helpers/paths";
import { ok } from "../helpers/ok";
import { getFileProbe } from "../helpers/fileExists";
import { streamToBuffer } from "../helpers/streamToBuffer";
import { Storage } from "../../src/Storage";
import { getSuiteScenarios, scenarioOptions, uniqueBucketName, useScenario } from "../helpers/getScenarios";

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] upload a file to a bucket`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucketName = uniqueBucketName(scenario);

    before(async (t) => {
      ok(await sab.storage.createBucket(bucketName));
    });

    after(async () => {
      ok(await sab.storage.deleteBucket(bucketName));
    });

    it("adds a file from a path", async (t) => {
      const targetPath = "path/image1.jpg";
      ok(await sab.storage.addFileFromPath({ bucketName, origPath: dataPath("image1.jpg"), targetPath }));
      assert.equal(await getFileProbe(sab.storage).exists(bucketName, targetPath), true);
    });

    it("adds a file from a stream", async (t) => {
      const targetPath = "stream/image1.jpg";
      ok(
        await sab.storage.addFileFromStream({
          bucketName,
          stream: fs.createReadStream(dataPath("image1.jpg")),
          targetPath,
        })
      );
      assert.equal(await getFileProbe(sab.storage).exists(bucketName, targetPath), true);
    });

    it("adds a file from a buffer", async (t) => {
      const targetPath = "buffer/image1.jpg";
      ok(
        await sab.storage.addFileFromBuffer({
          bucketName,
          buffer: await fs.promises.readFile(dataPath("image1.jpg")),
          targetPath,
        })
      );
      assert.equal(await getFileProbe(sab.storage).exists(bucketName, targetPath), true);
    });

    it("adds a file with addFile, which accepts a path, a buffer or a stream", async () => {
      const targetPath = "generic/image1.jpg";
      ok(await sab.storage.addFile({ bucketName, origPath: dataPath("image1.jpg"), targetPath }));
      assert.equal(await getFileProbe(sab.storage).exists(bucketName, targetPath), true);
    });

    it("adds a file in nested subdirectories", async () => {
      const targetPath = "a/b/c/image1.jpg";
      ok(await sab.storage.addFileFromPath({ bucketName, origPath: dataPath("image1.jpg"), targetPath }));
      assert.equal(await getFileProbe(sab.storage).exists(bucketName, targetPath), true);
    });

    it("overwrites an existing file", async () => {
      const targetPath = "overwrite.txt";
      ok(await sab.storage.addFileFromBuffer({ bucketName, buffer: Buffer.from("first"), targetPath }));
      ok(await sab.storage.addFileFromBuffer({ bucketName, buffer: Buffer.from("second"), targetPath }));
      const stream = ok(await sab.storage.getFileAsStream(bucketName, targetPath));
      assert.equal((await streamToBuffer(stream)).toString(), "second");
    });

    it("uses the selected bucket if no bucket name is given", async () => {
      const targetPath = "selected/image1.jpg";
      sab.storage.setSelectedBucket(bucketName);
      try {
        ok(await sab.storage.addFileFromPath({ origPath: dataPath("image1.jpg"), targetPath }));
      } finally {
        sab.storage.setSelectedBucket(null);
      }
      assert.equal(await getFileProbe(sab.storage).exists(bucketName, targetPath), true);
    });

    // A new Storage, so that the request that skips the bucket check is also the first request
    // of the adapter; it must not rely on an earlier request, for instance to log in.
    it("adds, reads and removes a file with checkIfBucketExists: false", async () => {
      const storage = new Storage(scenario.config());
      const targetPath = "unchecked/image1.jpg";
      const options = { checkIfBucketExists: false };
      ok(await storage.addFileFromPath({ bucketName, origPath: dataPath("image1.jpg"), targetPath, options }));
      const stream = ok(await storage.getFileAsStream(bucketName, targetPath, options));
      const body = await fs.promises.readFile(dataPath("image1.jpg"));
      assert.ok((await streamToBuffer(stream)).equals(body));
      assert.equal(ok(await storage.fileExists(bucketName, targetPath, options)), true);
      assert.equal(ok(await storage.sizeOf(bucketName, targetPath, options)), body.length);
      ok(await storage.removeFile(bucketName, targetPath, options));
      assert.equal(ok(await storage.fileExists(bucketName, targetPath, options)), false);
    });

    it("returns an error for a file that doesn't exist", async () => {
      const r = await sab.storage.addFileFromPath({
        bucketName,
        origPath: dataPath("does-not-exist.jpg"),
        targetPath: "does-not-exist.jpg",
      });
      assert.notEqual(r.error, null);
      assert.equal(r.value, null);
    });

    it("returns an error for a bucket that doesn't exist", async () => {
      const r = await sab.storage.addFileFromPath({
        bucketName: `sab-does-not-exist-${Date.now()}`,
        origPath: dataPath("image1.jpg"),
        targetPath: "image1.jpg",
      });
      assert.notEqual(r.error, null);
      assert.equal(r.value, null);
    });
  });
}
