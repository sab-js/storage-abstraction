// Checks, without network, that `checkIfBucketExists: false` in the config of an adapter skips
// the bucket check (see AbstractAdapter), with the local adapter: for a bucket that doesn't exist,
// fileExists returns an error with the check, and false without it, because the adapter then
// simply doesn't find the file.

import fs from "fs";
import os from "os";
import path from "path";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { Storage } from "../../src/Storage";
import { Provider } from "../../src/types/general";

let directory: string;
const missing = "bucket-that-does-not-exist";

before(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), "sab-check-bucket-"));
});

after(() => {
  fs.rmSync(directory, { recursive: true, force: true });
});

describe("checkIfBucketExists in the config", () => {
  it("by default the bucket is checked", async () => {
    const storage = new Storage({ provider: Provider.LOCAL, directory });
    const r = await storage.fileExists(missing, "file.txt");
    assert.equal(r.error, `No bucket '${missing}' found.`);
  });

  it("checkIfBucketExists: false skips the check", async () => {
    const storage = new Storage({ provider: Provider.LOCAL, directory, checkIfBucketExists: false });
    assert.deepEqual(await storage.fileExists(missing, "file.txt"), { value: false, error: null });
  });

  it("also from a config url", async () => {
    const storage = new Storage(`local://${directory}?checkIfBucketExists=false`);
    assert.deepEqual(await storage.fileExists(missing, "file.txt"), { value: false, error: null });
  });

  it("a call can still ask for the check", async () => {
    const storage = new Storage({ provider: Provider.LOCAL, directory, checkIfBucketExists: false });
    const r = await storage.fileExists(missing, "file.txt", { checkIfBucketExists: true });
    assert.equal(r.error, `No bucket '${missing}' found.`);
  });

  it("the bucket methods keep checking", async () => {
    const storage = new Storage({ provider: Provider.LOCAL, directory, checkIfBucketExists: false });
    const r = await storage.clearBucket(missing);
    assert.equal(r.error, `No bucket '${missing}' found.`);
  });
});
