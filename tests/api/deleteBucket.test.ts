import { describe, it, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { Storage } from "../../src/Storage";
import { uniqueBucketName } from "../helpers/uniqueBucketName";
import { getConfig } from "../helpers/config";
import { ok } from "../helpers/ok";
import { getProbe } from "../helpers/probe";
import { Provider } from "../../src/types/general";

const provider = Provider.B2;

describe("delete a bucket", () => {
  let storage: Storage;
  let bucketName: string;

  beforeEach(async () => {
    storage = new Storage(getConfig(provider));
    bucketName = uniqueBucketName(provider);
    ok(await storage.createBucket(bucketName));
  });

  // it("deletes an existing bucket", async () => {
  //   ok(await storage.deleteBucket(bucketName));
  //   assert.equal(await getProbe(storage).bucketExists(bucketName), false);
  // });

  it("deletes a bucket that still contains files", async (t) => {
    // t.after(async () => {
    //   ok(await storage.removeFile(bucketName, "image1.jpg"));
    //   ok(await storage.deleteBucket(bucketName));
    // });

    const r = ok(
      await storage.addFileFromPath({
        bucketName,
        origPath: "./tests/data/image1.jpg",
        targetPath: "image1.jpg",
      })
    );
    t.log(r);
    // const r = await storage.deleteBucket(bucketName);
    // t.log(r.value as string);
    // assert.notEqual(r.value, null);
  });

  // it("returns a message for a bucket that doesn't exist", async (t) => {
  //   t.after(async () => {
  //     ok(await storage.removeFile(bucketName, "image1.jpg"));
  //     ok(await storage.deleteBucket(bucketName));
  //   });

  //   const bn = "sab-does-not-exist-" + Date.now();
  //   const r = await storage.deleteBucket(bn);
  //   assert.equal(r.value, `No bucket '${bn}' found.`);
  // });
});
