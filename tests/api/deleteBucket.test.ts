import { describe, it, beforeEach, before, after } from "node:test";
import assert from "node:assert/strict";
import { Storage } from "../../src/Storage";
import { uniqueBucketName } from "../helpers/uniqueBucketName";
import { getConfig } from "../helpers/config";
import { ok } from "../helpers/ok";
import { getProbe } from "../helpers/probe";
import { Provider } from "../../src/types/general";
import { waitABit } from "../helpers/waitABit";

const provider = Provider.B2;

describe("delete a bucket", () => {
  let bucket: string;
  let storage: Storage;

  beforeEach(async () => {
    storage = new Storage(getConfig(provider));
    bucket = uniqueBucketName(provider);
    ok(await storage.createBucket(bucket));
  });

  it("deletes an existing bucket", async () => {
    // await waitABit(10000);
    ok(await storage.deleteBucket(bucket));
    assert.equal(await getProbe(storage).bucketExists(bucket), false);
  });

  // it("deletes a bucket that still contains files", async () => {
  //   /* … */
  // });

  // it("returns an error for a bucket that doesn't exist", async () => {
  //   const r = await storage.deleteBucket("sab-does-not-exist-" + Date.now());
  //   assert.notEqual(r.error, null);
  // });
});
