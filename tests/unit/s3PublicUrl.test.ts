// Checks, without network, the public url of the S3 adapters (AdapterAmazonS3, and AdapterS3 that
// extends it): with an endpoint the url is based on it, in the style the S3 client addresses the
// bucket; without an endpoint it's the url of Amazon S3.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AdapterS3 } from "../../src/AdapterS3";
import { AdapterAmazonS3 } from "../../src/AdapterAmazonS3";
import { Provider } from "../../src/types/general";

const credentials = { accessKeyId: "key", secretAccessKey: "secret" };

// _getPublicURL is protected; the public getPublicURL first checks the bucket, which needs network
async function publicUrl(adapter: AdapterAmazonS3): Promise<string | null> {
  // eslint-disable-next-line
  const r = await (adapter as any)._getPublicURL("the-bucket", "dir/file.jpg", {});
  assert.equal(r.error, null);
  return r.value;
}

describe("public url of the S3 adapters", () => {
  it("AdapterS3 has the provider s3", () => {
    const adapter = new AdapterS3({ provider: Provider.S3, ...credentials, region: "eu-west-1" });
    assert.equal(adapter.getProvider(), Provider.S3);
    assert.equal(adapter.configError, null);
  });

  it("without endpoint: the url of Amazon S3", async () => {
    const adapter = new AdapterAmazonS3({ provider: Provider.AWS, ...credentials, region: "eu-west-1" });
    assert.equal(await publicUrl(adapter), "https://the-bucket.s3.eu-west-1.amazonaws.com/dir/file.jpg");
  });

  it("with endpoint: the bucket as subdomain of the endpoint", async () => {
    const endpoint = "https://ams3.digitaloceanspaces.com";
    const adapter = new AdapterS3({ provider: Provider.S3, ...credentials, region: "ams3", endpoint });
    assert.equal(await publicUrl(adapter), "https://the-bucket.ams3.digitaloceanspaces.com/dir/file.jpg");
  });

  it("with endpoint and forcePathStyle: the bucket in the path", async () => {
    const endpoint = "http://localhost:9090/";
    const adapter = new AdapterS3({ provider: Provider.S3, ...credentials, endpoint, forcePathStyle: true });
    assert.equal(await publicUrl(adapter), "http://localhost:9090/the-bucket/dir/file.jpg");
  });

  it("keeps a path in the endpoint", async () => {
    const endpoint = "https://example.com/storage/";
    const adapter = new AdapterS3({ provider: Provider.S3, ...credentials, endpoint, forcePathStyle: true });
    assert.equal(await publicUrl(adapter), "https://example.com/storage/the-bucket/dir/file.jpg");
  });

  it("also with forcePathStyle from a config url", async () => {
    const adapter = new AdapterS3("s3://key:secret?endpoint=http://localhost:9090&forcePathStyle=true");
    assert.equal(await publicUrl(adapter), "http://localhost:9090/the-bucket/dir/file.jpg");
  });
});
