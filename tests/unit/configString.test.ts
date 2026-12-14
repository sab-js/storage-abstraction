// Checks that config strings are parsed into the right config object, per adapter. Creating
// an adapter doesn't connect to the service, so this needs no credentials or network.
//
// Values in the query string are strings; most adapters keep them that way, but some convert
// them: the S3 adapters convert "true"/"false" and maxAttempts, the MinIO adapter port and
// useSSL, the local adapter mode.
//
// The functional tests only use config objects; together with this test that covers config
// strings as well.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Storage } from "../../src/Storage";
import { Provider } from "../../src/types/general";
import { parseUrl } from "../../src/util";

type Fixture = {
  config: string;
  provider: Provider;
  // expected config, without the provider key (see the second test)
  expected: { [key: string]: unknown };
};

const azuriteConnectionString =
  "DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;AccountKey=a/b+c==;BlobEndpoint=http://127.0.0.1:10000/devstoreaccount1;";
const sasToken =
  "sv=2024-08-04&ss=b&srt=sco&sp=rwdlacup&se=2026-12-09T12:00:00Z&spr=https&sig=a%2Bb%2Fc%3D";

const fixtures: Array<Fixture> = [
  {
    config: "local://tests/test_directory@the-bucket?mode=0o750",
    provider: Provider.LOCAL,
    expected: { directory: "tests/test_directory", bucketName: "the-bucket", mode: 0o750 },
  },
  {
    // an invalid mode falls back to 0o777
    config: "local://tests/test_directory?mode=abc",
    provider: Provider.LOCAL,
    expected: { directory: "tests/test_directory", mode: 0o777 },
  },
  {
    config: "aws://key:se/cr+et@the-bucket?region=eu-west-1",
    provider: Provider.AWS,
    expected: {
      accessKeyId: "key",
      secretAccessKey: "se/cr+et",
      bucketName: "the-bucket",
      region: "eu-west-1",
    },
  },
  {
    // a secret may contain ":", "@" and "#" as is
    config: "aws://key:se:cr@e#t@the-bucket?region=eu-west-1",
    provider: Provider.AWS,
    expected: {
      accessKeyId: "key",
      secretAccessKey: "se:cr@e#t",
      bucketName: "the-bucket",
      region: "eu-west-1",
    },
  },
  {
    // a "?" must be URL encoded, it starts the query string; a "%" too, it starts an encoding
    config: `aws://key:${encodeURIComponent("se?cr%et")}@the-bucket?region=eu-west-1`,
    provider: Provider.AWS,
    expected: {
      accessKeyId: "key",
      secretAccessKey: "se?cr%et",
      bucketName: "the-bucket",
      region: "eu-west-1",
    },
  },
  {
    config: "s3://key:secret@the-bucket?region=eu-west-1&endpoint=https://s3.example.com",
    provider: Provider.S3,
    expected: {
      accessKeyId: "key",
      secretAccessKey: "secret",
      bucketName: "the-bucket",
      region: "eu-west-1",
      endpoint: "https://s3.example.com",
    },
  },
  {
    config:
      "b2-s3://key:secret@the-bucket?endpoint=https://s3.eu-central-003.backblazeb2.com&region=eu-central-003",
    provider: Provider.B2_S3,
    expected: {
      accessKeyId: "key",
      secretAccessKey: "secret",
      bucketName: "the-bucket",
      region: "eu-central-003",
      endpoint: "https://s3.eu-central-003.backblazeb2.com",
    },
  },
  {
    config:
      "r2://key:secret@the-bucket?endpoint=https://account.r2.cloudflarestorage.com&region=auto",
    provider: Provider.R2,
    expected: {
      accessKeyId: "key",
      secretAccessKey: "secret",
      bucketName: "the-bucket",
      region: "auto",
      endpoint: "https://account.r2.cloudflarestorage.com",
    },
  },
  {
    // AdapterS3 converts booleans and maxAttempts
    config:
      "s3://key:secret@?endpoint=http://127.0.0.1:9090&forcePathStyle=false&maxAttempts=5&region=1",
    provider: Provider.S3,
    expected: {
      accessKeyId: "key",
      secretAccessKey: "secret",
      endpoint: "http://127.0.0.1:9090",
      forcePathStyle: false,
      maxAttempts: 5,
      region: "1",
    },
  },
  {
    // AdapterAmazonS3, which the other S3 adapters extend, converts them as well
    config:
      "r2://key:secret@?endpoint=https://account.r2.cloudflarestorage.com&forcePathStyle=true&maxAttempts=3",
    provider: Provider.R2,
    expected: {
      accessKeyId: "key",
      secretAccessKey: "secret",
      endpoint: "https://account.r2.cloudflarestorage.com",
      forcePathStyle: true,
      maxAttempts: 3,
    },
  },
  {
    config: "cloudflare://key:secret@?endpoint=https://account.r2.cloudflarestorage.com",
    provider: Provider.R2,
    expected: {
      accessKeyId: "key",
      secretAccessKey: "secret",
      endpoint: "https://account.r2.cloudflarestorage.com",
    },
  },
  {
    config: "cubbit://key:secret@the-bucket?endpoint=https://s3.cubbit.eu&region=eu-west-1",
    provider: Provider.CUBBIT,
    expected: {
      accessKeyId: "key",
      secretAccessKey: "secret",
      bucketName: "the-bucket",
      region: "eu-west-1",
      endpoint: "https://s3.cubbit.eu",
    },
  },
  {
    // the adapter adds forcePathStyle and signatureVersion
    config: "minio-s3://key:secret@the-bucket?endpoint=https://play.min.io&region=us-east-1",
    provider: Provider.MINIO_S3,
    expected: {
      accessKeyId: "key",
      secretAccessKey: "secret",
      bucketName: "the-bucket",
      endpoint: "https://play.min.io",
      region: "us-east-1",
      forcePathStyle: true,
      signatureVersion: "v4",
    },
  },
  {
    // the adapter converts port and useSSL
    config:
      "minio://key:secret@the-bucket?endPoint=play.min.io&port=9000&useSSL=false&region=eu-west-1",
    provider: Provider.MINIO,
    expected: {
      accessKey: "key",
      secretKey: "secret",
      bucketName: "the-bucket",
      endPoint: "play.min.io",
      port: 9000,
      useSSL: false,
      region: "eu-west-1",
    },
  },
  {
    config: "b2://keyid:key@the-bucket",
    provider: Provider.B2,
    expected: { applicationKeyId: "keyid", applicationKey: "key", bucketName: "the-bucket" },
  },
  {
    config: "azure://account:a/b+c==@the-bucket",
    provider: Provider.AZURE,
    expected: { accountName: "account", accountKey: "a/b+c==", bucketName: "the-bucket" },
  },
  {
    // passwordless
    config: "azure://account@the-bucket?blobDomain=http://127.0.0.1:10000",
    provider: Provider.AZURE,
    expected: {
      accountName: "account",
      bucketName: "the-bucket",
      blobDomain: "http://127.0.0.1:10000",
    },
  },
  {
    // the value of connectionString contains "=" and ":"
    config: `azure://@the-bucket?connectionString=${azuriteConnectionString}`,
    provider: Provider.AZURE,
    expected: { connectionString: azuriteConnectionString, bucketName: "the-bucket" },
  },
  {
    // a SAS token contains "&", so it must be URL encoded
    config: `azure://account@the-bucket?sasToken=${encodeURIComponent(sasToken)}`,
    provider: Provider.AZURE,
    expected: { accountName: "account", sasToken, bucketName: "the-bucket" },
  },
  {
    // keyFilename in a config url is tested in googleAuth.test.ts, it needs an existing key file
    config: "gs://?apiEndpoint=http://127.0.0.1:4443&projectId=my-project",
    provider: Provider.GS,
    expected: { apiEndpoint: "http://127.0.0.1:4443", projectId: "my-project" },
  },
  {
    config: "gcs://@the-bucket?projectId=my-project",
    provider: Provider.GS,
    expected: { bucketName: "the-bucket", projectId: "my-project" },
  },
];

describe("config strings", () => {
  for (const f of fixtures) {
    describe(f.config, () => {
      it("is parsed into the right config", () => {
        const storage = new Storage(f.config);
        assert.equal(storage.configError, null);
        assert.equal(storage.getProvider(), f.provider);
        const { provider, ...config } = storage.config;
        assert.deepEqual(config, f.expected);
      });

      it("stores the provider as `provider`", () => {
        const storage = new Storage(f.config);
        assert.equal(storage.config.provider, f.config.substring(0, f.config.indexOf("://")));
      });
    });
  }
});

describe("local mode", () => {
  const directory = "tests/test_directory";
  const cases: Array<[unknown, number]> = [
    [undefined, 0o777],
    [0o750, 0o750],
    ["0o750", 0o750],
    ["488", 0o750],
    ["abc", 0o777],
  ];
  for (const [mode, expected] of cases) {
    it(`mode ${String(mode)} in a config object becomes 0o${expected.toString(8)}`, () => {
      const storage = new Storage({ provider: Provider.LOCAL, directory, mode });
      assert.equal(storage.configError, null);
      assert.equal(storage.config.mode, expected);
    });
  }
  it("a negative mode is a config error", () => {
    const storage = new Storage({ provider: Provider.LOCAL, directory, mode: -1 });
    assert.notEqual(storage.configError, null);
  });
});

describe("parseUrl", () => {
  const cases: Array<[string, { [key: string]: string | null }]> = [
    [
      "minio://key:secret@the-bucket:9000?endPoint=x",
      { username: "key", password: "secret", host: "the-bucket", port: "9000" },
    ],
    // without "@" the third part is the port
    [
      "minio://key:secret:9000?endPoint=x",
      { username: "key", password: "secret", host: null, port: "9000" },
    ],
    // with "@" a ":" belongs to the password
    [
      "aws://key:se:cret@the-bucket",
      { username: "key", password: "se:cret", host: "the-bucket", port: null },
    ],
    ["aws://key%3Aid:secret@", { username: "key:id", password: "secret", host: null, port: null }],
  ];
  for (const [url, expected] of cases) {
    it(url, () => {
      const { value, error } = parseUrl(url);
      assert.equal(error, null);
      const { username, password, host, port } = value!;
      assert.deepEqual({ username, password, host, port }, expected);
    });
  }
});
