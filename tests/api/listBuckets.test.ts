import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";
import { useBucket } from "../helpers/useBucket";

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] list buckets`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucketName = useBucket(sab, scenario);

    it("lists the buckets, including the one that was just created", async () => {
      const buckets = ok(await sab.storage.listBuckets());
      assert.ok(Array.isArray(buckets));
      assert.ok(buckets.includes(bucketName));
    });
  });
}
