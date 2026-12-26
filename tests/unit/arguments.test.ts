// Checks how the overloaded arguments of the public API are parsed (src/arguments.ts).
// A bucket name that isn't passed is returned as undefined; resolving the selected bucket is
// left to checkBucket(), so these functions need no adapter or network.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  parseCreateBucketArgs,
  parseFileArgs,
  parseListFilesArgs,
  shouldCheckIfBucketExists,
  checkIfBucketExistsByDefault,
} from "../../src/arguments";

describe("parseFileArgs", () => {
  it("parses (bucketName, fileName, options)", () => {
    assert.deepEqual(parseFileArgs("bucket", "file.txt", { start: 1 }), {
      bucketName: "bucket",
      fileName: "file.txt",
      options: { start: 1 },
      error: null,
    });
  });

  it("parses (fileName, options) without a bucket name", () => {
    assert.deepEqual(parseFileArgs("file.txt", { start: 1 }), {
      bucketName: undefined,
      fileName: "file.txt",
      options: { start: 1 },
      error: null,
    });
  });

  it("parses (undefined, fileName, options), as addFile() passes it", () => {
    assert.deepEqual(parseFileArgs(undefined, "file.txt", { start: 1 }), {
      bucketName: undefined,
      fileName: "file.txt",
      options: { start: 1 },
      error: null,
    });
  });

  it("returns empty options if none or no object are passed", () => {
    assert.deepEqual(parseFileArgs("bucket", "file.txt").options, {});
    assert.deepEqual(parseFileArgs("file.txt", null).options, {});
    assert.deepEqual(parseFileArgs("file.txt", true).options, {});
  });

  it("copies the options", () => {
    const options = { start: 1 };
    const parsed = parseFileArgs("bucket", "file.txt", options);
    assert.notEqual(parsed.options, options);
    parsed.options.start = 2;
    assert.equal(options.start, 1);
  });

  it("returns an error without a file name", () => {
    assert.equal(parseFileArgs().error, "Please provide a filename");
    assert.equal(parseFileArgs(undefined, undefined, {}).error, "Please provide a filename");
  });
});

describe("parseListFilesArgs", () => {
  it("parses (bucketName, numFiles)", () => {
    assert.deepEqual(parseListFilesArgs("bucket", 10), { bucketName: "bucket", numFiles: 10 });
  });

  it("parses (bucketName) with the default number of files", () => {
    assert.deepEqual(parseListFilesArgs("bucket"), { bucketName: "bucket", numFiles: 10000 });
  });

  it("parses (numFiles) without a bucket name", () => {
    assert.deepEqual(parseListFilesArgs(10), { bucketName: undefined, numFiles: 10 });
  });

  it("parses no arguments", () => {
    assert.deepEqual(parseListFilesArgs(), { bucketName: undefined, numFiles: 10000 });
  });
});

describe("parseCreateBucketArgs", () => {
  it("parses (bucketName, options)", () => {
    assert.deepEqual(parseCreateBucketArgs("bucket", { public: true }), {
      bucketName: "bucket",
      options: { public: true },
    });
  });

  it("parses (options) without a bucket name", () => {
    assert.deepEqual(parseCreateBucketArgs({ public: true }), { bucketName: undefined, options: { public: true } });
  });

  it("parses no arguments", () => {
    assert.deepEqual(parseCreateBucketArgs(), { bucketName: undefined, options: {} });
  });

  it("passes an empty string on, so that its name is validated", () => {
    assert.equal(parseCreateBucketArgs("").bucketName, "");
  });
});

describe("shouldCheckIfBucketExists", () => {
  it("is true by default", () => {
    assert.equal(shouldCheckIfBucketExists({}), true);
  });

  it("follows the option checkIfBucketExists", () => {
    assert.equal(shouldCheckIfBucketExists({ checkIfBucketExists: false }), false);
    assert.equal(shouldCheckIfBucketExists({ checkIfBucketExists: true }), true);
  });

  it("uses the default from the config without the option", () => {
    assert.equal(shouldCheckIfBucketExists({}, false), false);
    assert.equal(shouldCheckIfBucketExists({}, true), true);
  });

  it("the option wins over the default from the config", () => {
    assert.equal(shouldCheckIfBucketExists({ checkIfBucketExists: true }, false), true);
    assert.equal(shouldCheckIfBucketExists({ checkIfBucketExists: false }, true), false);
  });
});

describe("checkIfBucketExistsByDefault", () => {
  it("is true without the setting, and without config", () => {
    assert.equal(checkIfBucketExistsByDefault({}), true);
    assert.equal(checkIfBucketExistsByDefault(undefined), true);
  });

  it("is false for checkIfBucketExists: false, also as a string from a config url", () => {
    assert.equal(checkIfBucketExistsByDefault({ checkIfBucketExists: false }), false);
    assert.equal(checkIfBucketExistsByDefault({ checkIfBucketExists: "false" }), false);
  });

  it("is true for checkIfBucketExists: true", () => {
    assert.equal(checkIfBucketExistsByDefault({ checkIfBucketExists: true }), true);
    assert.equal(checkIfBucketExistsByDefault({ checkIfBucketExists: "true" }), true);
  });
});
