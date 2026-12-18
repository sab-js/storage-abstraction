import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";
import { useBucket } from "../helpers/useBucket";

for (const scenario of getSuiteScenarios()) {
  const options = scenario.limitations?.signedUrls
    ? { skip: scenario.limitations.signedUrls }
    : scenarioOptions(scenario);
  describe(`[${scenario.id}] get a presigned upload url`, options, () => {
    const sab = useScenario(scenario);
    const bucketName = useBucket(sab, scenario);

    it("returns an object with a url", async () => {
      const value = ok(await sab.storage.getPresignedUploadURL(bucketName, "upload.jpg"));
      assert.equal(typeof value.url, "string");
    });
  });
}
