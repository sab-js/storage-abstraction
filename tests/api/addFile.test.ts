import fs from "fs";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { Storage } from "../../src/Storage";
import { uniqueBucketName } from "../helpers/uniqueBucketName";
import { dataPath } from "../helpers/paths";
import { getConfig } from "../helpers/config";
import { ok } from "../helpers/ok";
import { getFileProbe } from "../helpers/fileExists";
import { getProviders } from "../helpers/providerList";

const providers = getProviders();

for (const provider of providers) {
  describe(`[${provider}] upload a file to a bucket`, () => {
    const storage = new Storage(getConfig(provider));
    const bucketName = uniqueBucketName(provider);

    before(async (t) => {
      ok(await storage.createBucket(bucketName));
    });

    after(async () => {
      ok(await storage.deleteBucket(bucketName));
    });

    it("adds a file from a path", async (t) => {
      const targetPath = "path/image1.jpg";
      ok(
        await storage.addFileFromPath({
          bucketName,
          origPath: dataPath("image1.jpg"),
          targetPath,
        })
      );
      assert.equal(await getFileProbe(storage).exists(bucketName, targetPath), true);
    });

    it("adds a file from a stream", async (t) => {
      const targetPath = "stream/image1.jpg";
      ok(
        await storage.addFileFromStream({
          bucketName,
          stream: fs.createReadStream(dataPath("image1.jpg")),
          targetPath,
        })
      );
      assert.equal(await getFileProbe(storage).exists(bucketName, targetPath), true);
    });

    it("adds a file from a buffer", async (t) => {
      const targetPath = "buffer/image1.jpg";
      ok(
        await storage.addFileFromBuffer({
          bucketName,
          buffer: await fs.promises.readFile(dataPath("image1.jpg")),
          targetPath,
        })
      );
      assert.equal(await getFileProbe(storage).exists(bucketName, targetPath), true);
    });
  });
}
