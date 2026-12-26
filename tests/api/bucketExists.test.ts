import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";
import { useBucket } from "../helpers/useBucket";

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] check if a bucket exists`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucketName = useBucket(sab, scenario);

    it("returns true for an existing bucket", async () => {
      assert.equal(ok(await sab.storage.bucketExists(bucketName)), true);
    });

    it("returns false for a bucket that doesn't exist", async () => {
      assert.equal(ok(await sab.storage.bucketExists(`sab-does-not-exist-${Date.now()}`)), false);
    });

    it("uses the selected bucket if no bucket name is given", async () => {
      sab.storage.setSelectedBucket(bucketName);
      try {
        assert.equal(ok(await sab.storage.bucketExists()), true);
      } finally {
        sab.storage.setSelectedBucket(null);
      }
    });
  });
}
