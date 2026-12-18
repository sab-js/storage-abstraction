import { suite, test, after } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import { getBucketProbe } from "../helpers/bucketExists";
import {
  getSuiteScenarios,
  scenarioOptions,
  uniqueBucketName,
  useScenario,
} from "../helpers/getScenarios";

for (const scenario of getSuiteScenarios()) {
  suite(`[${scenario.id}] create a new bucket`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucket = uniqueBucketName(scenario);
    const selectedBucket = uniqueBucketName(scenario);

    after(async () => {
      for (const b of [bucket, selectedBucket]) {
        await sab.storage.deleteBucket(b);
      }
    });

    test("creates a bucket", async () => {
      assert.equal(ok(await sab.storage.createBucket(bucket)), "ok");
      assert.equal(await getBucketProbe(sab.storage).exists(bucket), true);
    });

    test("returns an error if the bucket already exists", async () => {
      const r = await sab.storage.createBucket(bucket);
      assert.notEqual(r.error, null);
      assert.equal(r.value, null);
    });

    test("returns an error for an invalid bucket name", async () => {
      for (const name of ["", "null", "undefined"]) {
        const r = await sab.storage.createBucket(name);
        assert.notEqual(r.error, null, `bucket name "${name}"`);
        assert.equal(r.value, null, `bucket name "${name}"`);
      }
    });

    test("creates the selected bucket if no bucket name is given", async () => {
      sab.storage.setSelectedBucket(selectedBucket);
      try {
        assert.equal(ok(await sab.storage.createBucket()), "ok");
      } finally {
        sab.storage.setSelectedBucket(null);
      }
      assert.equal(await getBucketProbe(sab.storage).exists(selectedBucket), true);
    });

    test("returns an error without bucket name and without selected bucket", async () => {
      const r = await sab.storage.createBucket();
      assert.notEqual(r.error, null);
      assert.equal(r.value, null);
    });
  });
}
