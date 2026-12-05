import { suite, test, after } from "node:test";
import assert from "node:assert/strict";
import { Storage } from "../../src/Storage";
import { uniqueBucketName } from "../helpers/uniqueBucketName";
import { getConfig } from "../helpers/config";
import { getProbe } from "../helpers/probe";
import { Provider } from "../../src/types/general";

const provider = Provider.B2;

suite("delete all buckets", () => {
  const storage = new Storage(getConfig(provider));
  const bucket = uniqueBucketName(provider);

  test("delete buckets", async (t) => {
    const r = await storage.deleteBucket();
    assert.equal(r.error, null);
    assert.equal(await getProbe(storage).bucketExists(bucket), true);
  });

  after(async () => {
    storage.deleteBucket(bucket);
    assert.equal(await getProbe(storage).bucketExists(bucket), false);
  });
});
