// Runs a short smoke test for the scenarios that aren't a provider's default: the other ways
// to log in to Azure and Google Cloud. The functional tests run the default scenario of every
// provider, see tests/helpers/getScenarios.ts.

import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import {
  getExtraScenarios,
  scenarioOptions,
  uniqueBucketName,
  useScenario,
} from "../helpers/getScenarios";

for (const scenario of getExtraScenarios()) {
  describe(`[${scenario.id}] configure and log in`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucketName = uniqueBucketName(scenario);
    const targetPath = "hello.txt";
    let bucketCreated = false;

    // only clean up if a test failed halfway; the last test deletes the bucket
    after(async () => {
      if (bucketCreated) {
        await sab.storage.deleteBucket(bucketName);
      }
    });

    it("creates the adapter for the right provider", () => {
      assert.equal(sab.storage.getProvider(), scenario.provider);
    });

    it("creates a bucket", async () => {
      ok(await sab.storage.createBucket(bucketName));
      bucketCreated = true;
    });

    it("adds a file", async () => {
      ok(
        await sab.storage.addFileFromBuffer({
          bucketName,
          buffer: Buffer.from("hello"),
          targetPath,
        })
      );
    });

    it("lists the file", async () => {
      const files = ok(await sab.storage.listFiles(bucketName));
      assert.deepEqual(
        files.map(([name]) => name),
        [targetPath]
      );
    });

    it("deletes the bucket", async () => {
      ok(await sab.storage.deleteBucket(bucketName));
      bucketCreated = false;
    });
  });
}
