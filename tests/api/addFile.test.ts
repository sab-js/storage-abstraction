import fs from "fs";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { dataPath } from "../helpers/paths";
import { ok } from "../helpers/ok";
import { getFileProbe } from "../helpers/fileExists";
import {
  getSuiteScenarios,
  scenarioOptions,
  uniqueBucketName,
  useScenario,
} from "../helpers/getScenarios";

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
      ok(
        await sab.storage.addFileFromPath({
          bucketName,
          origPath: dataPath("image1.jpg"),
          targetPath,
        })
      );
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
  });
}
