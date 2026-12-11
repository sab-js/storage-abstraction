import { suite, test, after } from "node:test";
import assert from "node:assert/strict";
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

    after(async (t) => {
      const r = await sab.storage.deleteBucket(bucket);
      assert.equal(r.error, null);
      assert.equal(await getBucketProbe(sab.storage).exists(bucket), false);
    });

    test("create bucket", async (t) => {
      const r = await sab.storage.createBucket(bucket);
      assert.equal(r.error, null);
      assert.equal(await getBucketProbe(sab.storage).exists(bucket), true);
    });
  });
}
