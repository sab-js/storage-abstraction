import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";
import { useBucket } from "../helpers/useBucket";
import { Provider } from "../../src/types/general";

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] get the public url of a file`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucketName = useBucket(sab, scenario, { "image1.jpg": "image1.jpg" });

    it("returns an error for a file that doesn't exist", async () => {
      const r = await sab.storage.getPublicURL(bucketName, "missing.jpg", { noCheck: true });
      assert.notEqual(r.error, null);
      assert.equal(r.value, null);
    });

    it("returns an error for a bucket that doesn't exist", async () => {
      const r = await sab.storage.getPublicURL(`${bucketName}-missing`, "image1.jpg", {
        noCheck: true,
      });
      assert.notEqual(r.error, null);
      assert.equal(r.value, null);
    });

    // documented: Cloudflare R2 only has public urls with a custom domain
    if (scenario.provider === Provider.R2) {
      it("returns an error, this provider has no public urls", async () => {
        const r = await sab.storage.getPublicURL(bucketName, "image1.jpg", { noCheck: true });
        assert.notEqual(r.error, null);
      });
      return;
    }

    // documented: for Cubbit the check if the bucket is public is skipped
    if (scenario.provider !== Provider.CUBBIT && scenario.provider !== Provider.LOCAL) {
      it("returns an error for a file in a private bucket", async () => {
        const r = await sab.storage.getPublicURL(bucketName, "image1.jpg");
        assert.notEqual(r.error, null);
        assert.equal(r.value, null);
      });
    }

    it("returns a url with noCheck, without checking if the bucket is public", async () => {
      const url = ok(await sab.storage.getPublicURL(bucketName, "image1.jpg", { noCheck: true }));
      assert.match(url, /image1\.jpg/);
    });
  });
}
