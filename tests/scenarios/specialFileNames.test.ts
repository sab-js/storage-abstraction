import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { ok } from "../helpers/ok";
import {
  getSuiteScenarios,
  scenarioOptions,
  uniqueBucketName,
  useScenario,
} from "../helpers/getScenarios";
import { streamToBuffer } from "../helpers/streamToBuffer";

// file names with spaces, nested directories, non-ASCII characters and characters that need
// to be encoded in urls
const names = [
  "with space.txt",
  "dir with space/file.txt",
  "deep/nested/directory/file.txt",
  "ñandú-日本語.txt",
  "plus+and&ampersand.txt",
  "hash#and%percent.txt",
];

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] scenario: special file names`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);
    const bucketName = uniqueBucketName(scenario);

    before(async () => {
      ok(await sab.storage.createBucket(bucketName));
    });

    after(async () => {
      await sab.storage.deleteBucket(bucketName);
    });

    for (const name of names) {
      it(`adds, reads and removes "${name}"`, async () => {
        ok(
          await sab.storage.addFileFromBuffer({
            bucketName,
            buffer: Buffer.from(name),
            targetPath: name,
          })
        );
        assert.equal(ok(await sab.storage.fileExists(bucketName, name)), true);
        const listed = ok(await sab.storage.listFiles(bucketName)).map(([n]) => n);
        assert.ok(listed.includes(name), `listFiles returned ${JSON.stringify(listed)}`);
        const stream = ok(await sab.storage.getFileAsStream(bucketName, name));
        assert.equal((await streamToBuffer(stream)).toString(), name);
        ok(await sab.storage.removeFile(bucketName, name));
        assert.equal(ok(await sab.storage.fileExists(bucketName, name)), false);
      });
    }
  });
}
