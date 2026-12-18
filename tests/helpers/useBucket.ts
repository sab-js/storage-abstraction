import { before, after } from "node:test";
import { Storage } from "../../src/Storage";
import { ConfigScenario, uniqueBucketName } from "./getScenarios";
import { dataPath } from "./paths";
import { ok } from "./ok";

/**
 * Call this inside the describe() of a scenario, after useScenario(): creates a bucket with
 * a unique name in a before() hook, adds the files (target path in the bucket -> file in
 * tests/data), and deletes the bucket in an after() hook.
 */
export function useBucket(
  sab: { readonly storage: Storage },
  scenario: ConfigScenario,
  files: { [targetPath: string]: string } = {}
): string {
  const bucketName = uniqueBucketName(scenario);
  before(async () => {
    ok(await sab.storage.createBucket(bucketName));
    for (const [targetPath, file] of Object.entries(files)) {
      ok(await sab.storage.addFileFromPath({ bucketName, origPath: dataPath(file), targetPath }));
    }
  });
  after(async () => {
    await sab.storage.deleteBucket(bucketName);
  });
  return bucketName;
}
