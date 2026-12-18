import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";
import { useBucket } from "../helpers/useBucket";
import { Provider } from "../../src/types/general";

// documented: Cloudflare R2 and Cubbit have no way to check if a bucket is public
const unsupported = [Provider.R2, Provider.CUBBIT];

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] check if a bucket is public`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucketName = useBucket(sab, scenario);

    if (scenario.provider === Provider.LOCAL) {
      it("returns true, a local bucket is always public", async () => {
        assert.equal(ok(await sab.storage.bucketIsPublic(bucketName)), true);
      });
    } else if (unsupported.includes(scenario.provider)) {
      it("returns an error, this provider doesn't support it", async () => {
        const r = await sab.storage.bucketIsPublic(bucketName);
        assert.notEqual(r.error, null);
      });
    } else {
      it(
        "returns false for a private bucket",
        { skip: scenario.limitations?.bucketIsPublic },
        async () => {
          assert.equal(ok(await sab.storage.bucketIsPublic(bucketName)), false);
        }
      );
    }
  });
}
