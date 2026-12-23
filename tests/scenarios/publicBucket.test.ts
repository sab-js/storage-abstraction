import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import {
  getSuiteScenarios,
  scenarioOptions,
  uniqueBucketName,
  useScenario,
} from "../helpers/getScenarios";
import fs from "fs";
import { Provider } from "../../src/types/general";
import { dataPath } from "../helpers/paths";

// documented: Cloudflare R2 and the S3 API of Backblaze can't create public buckets, and Cloudflare
// R2 and Cubbit can't tell if a bucket is public; the local adapter has no urls
const skip = [Provider.R2, Provider.B2_S3, Provider.CUBBIT, Provider.LOCAL];

for (const scenario of getSuiteScenarios()) {
  const options = skip.includes(scenario.provider)
    ? { skip: "this provider doesn't support public buckets" }
    : scenario.limitations?.publicBuckets
      ? { skip: scenario.limitations.publicBuckets }
      : scenarioOptions(scenario);
  describe(`[${scenario.id}] scenario: a public bucket`, options, () => {
    const sab = useScenario(scenario);
    const bucketName = uniqueBucketName(scenario);

    after(async () => {
      await sab.storage.deleteBucket(bucketName);
    });

    it("creates a public bucket", async () => {
      ok(await sab.storage.createBucket(bucketName, { public: true }));
      assert.equal(ok(await sab.storage.bucketIsPublic(bucketName)), true);
    });

    it("returns a public url that gives the file", async () => {
      ok(
        await sab.storage.addFileFromPath({
          bucketName,
          origPath: dataPath("image1.jpg"),
          targetPath: "image1.jpg",
        })
      );
      const url = ok(await sab.storage.getPublicURL(bucketName, "image1.jpg"));
      const response = await fetch(url);
      assert.equal(response.status, 200);
      const body = Buffer.from(await response.arrayBuffer());
      assert.ok(body.equals(await fs.promises.readFile(dataPath("image1.jpg"))));
    });

    it("returns a public url of a file in a subdirectory that gives the file", async () => {
      const targetPath = "subdir/image1.jpg";
      ok(
        await sab.storage.addFileFromPath({
          bucketName,
          origPath: dataPath("image1.jpg"),
          targetPath,
        })
      );
      const url = ok(await sab.storage.getPublicURL(bucketName, targetPath));
      const response = await fetch(url);
      assert.equal(response.status, 200);
      const body = Buffer.from(await response.arrayBuffer());
      assert.ok(body.equals(await fs.promises.readFile(dataPath("image1.jpg"))));
    });
  });
}
