import fs from "fs";
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";
import { useBucket } from "../helpers/useBucket";
import { dataPath } from "../helpers/paths";
import { streamToBuffer } from "../helpers/streamToBuffer";

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] get a file as a stream`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucketName = useBucket(sab, scenario, { "image1.jpg": "image1.jpg" });
    let original: Buffer;

    before(async () => {
      original = await fs.promises.readFile(dataPath("image1.jpg"));
    });

    const read = async (options?: { start?: number; end?: number }) =>
      streamToBuffer(ok(await sab.storage.getFileAsStream(bucketName, "image1.jpg", options)));

    it("returns the whole file", async () => {
      assert.ok((await read()).equals(original));
    });

    it("returns the bytes from start to end, end included", async () => {
      assert.ok((await read({ start: 0, end: 1999 })).equals(original.subarray(0, 2000)));
    });

    it("returns the bytes up to end if only end is given", async () => {
      assert.ok((await read({ end: 1999 })).equals(original.subarray(0, 2000)));
    });

    it("returns the bytes from start if only start is given", async () => {
      assert.ok((await read({ start: 2000 })).equals(original.subarray(2000)));
    });

    it("returns an error for a file that doesn't exist", async () => {
      const r = await sab.storage.getFileAsStream(bucketName, "does-not-exist.jpg");
      assert.notEqual(r.error, null);
      assert.equal(r.value, null);
    });

    it("uses the selected bucket if no bucket name is given", async () => {
      sab.storage.setSelectedBucket(bucketName);
      try {
        const stream = ok(await sab.storage.getFileAsStream("image1.jpg"));
        assert.ok((await streamToBuffer(stream)).equals(original));
      } finally {
        sab.storage.setSelectedBucket(null);
      }
    });
  });
}
