import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";
import { useBucket } from "../helpers/useBucket";
import fs from "fs";
import { Provider } from "../../src/types/general";
import { dataPath } from "../helpers/paths";
import { waitABit } from "../helpers/waitABit";

for (const scenario of getSuiteScenarios()) {
  const options = scenario.limitations?.signedUrls
    ? { skip: scenario.limitations.signedUrls }
    : scenarioOptions(scenario);
  describe(`[${scenario.id}] get a signed url of a file`, options, () => {
    const sab = useScenario(scenario);
    const bucketName = useBucket(sab, scenario, { "image1.jpg": "image1.jpg" });

    it("returns a url", async () => {
      const url = ok(await sab.storage.getSignedURL(bucketName, "image1.jpg"));
      assert.match(url, /image1\.jpg/);
    });

    it("returns an error for a file that doesn't exist", async () => {
      const r = await sab.storage.getSignedURL(bucketName, "missing.jpg");
      assert.notEqual(r.error, null);
      assert.equal(r.value, null);
    });

    it("returns an error for a bucket that doesn't exist", async () => {
      const r = await sab.storage.getSignedURL(`${bucketName}-missing`, "image1.jpg");
      assert.notEqual(r.error, null);
      assert.equal(r.value, null);
    });

    // the local adapter returns a path, like getPublicURL
    if (scenario.provider !== Provider.LOCAL) {
      it("returns a url that gives the file", async () => {
        const url = ok(await sab.storage.getSignedURL(bucketName, "image1.jpg", { expiresIn: 60 }));
        const response = await fetch(url);
        assert.equal(response.status, 200);
        const body = Buffer.from(await response.arrayBuffer());
        assert.ok(body.equals(await fs.promises.readFile(dataPath("image1.jpg"))));
      });

      it(
        "returns a url that doesn't give the file after it has expired",
        { skip: scenario.limitations?.expiredUrls },
        async () => {
          const url = ok(
            await sab.storage.getSignedURL(bucketName, "image1.jpg", { expiresIn: 1 })
          );
          await waitABit(3000);
          const response = await fetch(url);
          assert.equal(response.ok, false, `HTTP ${response.status}`);
        }
      );
    }
  });
}
