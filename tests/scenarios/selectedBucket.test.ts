import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import {
  getSuiteScenarios,
  scenarioOptions,
  uniqueBucketName,
  useScenario,
} from "../helpers/getScenarios";
import { streamToBuffer } from "../helpers/streamToBuffer";
import { Storage } from "../../src/Storage";

// a Storage with bucketName in its config: every call without a bucket name uses that bucket
for (const scenario of getSuiteScenarios()) {
  describe(
    `[${scenario.id}] scenario: work with the selected bucket`,
    scenarioOptions(scenario),
    () => {
      const sab = useScenario(scenario);
      const bucketName = uniqueBucketName(scenario);
      let storage: Storage;

      before(() => {
        const config = scenario.config();
        assert.equal(typeof config, "object", "this scenario needs a config object");
        storage = new Storage({ ...(config as object), bucketName } as never);
        assert.equal(storage.configError, null);
      });

      after(async () => {
        await sab.storage.deleteBucket(bucketName);
      });

      it("selects the bucket from the config", () => {
        assert.equal(storage.getSelectedBucket(), bucketName);
      });

      it("creates the selected bucket", async () => {
        ok(await storage.createBucket());
        assert.equal(ok(await storage.bucketExists()), true);
      });

      it("adds, lists, reads and removes a file without passing a bucket name", async () => {
        ok(
          await storage.addFileFromBuffer({ buffer: Buffer.from("hello"), targetPath: "hello.txt" })
        );
        assert.deepEqual(ok(await storage.listFiles()), [["hello.txt", 5]]);
        assert.equal(ok(await storage.fileExists("hello.txt")), true);
        assert.equal(ok(await storage.sizeOf("hello.txt")), 5);
        const stream = ok(await storage.getFileAsStream("hello.txt"));
        assert.equal((await streamToBuffer(stream)).toString(), "hello");
        ok(await storage.removeFile("hello.txt"));
        assert.deepEqual(ok(await storage.listFiles()), []);
      });

      it("deletes the selected bucket, after which no bucket is selected", async () => {
        ok(await storage.deleteBucket());
        assert.equal(storage.getSelectedBucket(), null);
        const r = await storage.listFiles();
        assert.notEqual(r.error, null);
      });
    }
  );
}
