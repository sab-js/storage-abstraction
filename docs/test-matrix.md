# Emulators

| Adapter             | Provider id | Javascript SDK        | Emulator               | remarks                                                            |
| ------------------- | ----------- | --------------------- | ---------------------- | ------------------------------------------------------------------ |
| AdapterLocal        | `local`     | none                  | filesystem             |                                                                    |
| AdapterAmazonS3     | `aws`       | @aws-sdk/client-s3    | adobe/s3mock           | `forcePathStyle: true`, S3Mock doesn't support virtual-hosted urls |
| AdapterS3           | `s3`        | @aws-sdk/client-s3    | adobe/s3mock           | `forcePathStyle: true`, S3Mock doesn't support virtual-hosted urls |
| AdapterBackblazeS3  | `b2-s3`     | @aws-sdk/client-s3    | adobe/s3mock           | `forcePathStyle: true`, S3Mock doesn't support virtual-hosted urls |
| AdapterCloudflareS3 | `r2`        | @aws-sdk/client-s3    | adobe/s3mock           | `forcePathStyle: true`, S3Mock doesn't support virtual-hosted urls |
| AdapterCubbitS3     | `cubbit`    | @aws-sdk/client-s3    | adobe/s3mock           | `forcePathStyle: true`, S3Mock doesn't support virtual-hosted urls |
| AdapterMinioS3      | `minio-s3`  | @aws-sdk/client-s3    | pgsty/silo             | Silo is a community fork of MinIO                                  |
| AdapterMinio        | `minio`     | minio                 | pgsty/silo             | Silo is a community fork of MinIO                                  |
| AdapterBackblazeB2  | `b2`        | backblaze-b2          | N/A                    | there is no emulator for the Backblaze B2 native API               |
| AdapterAzureBlob    | `azure`     | @azure/storage-blob   | azurite                |                                                                    |
| AdapterGoogleCloud  | `gs`        | @google-cloud/storage | fsouza/fake-gcs-server |                                                                    |

Emulator configs are the scenarios with `target: "emulator"` in `tests/helpers/scenarios.ts`, the containers are in `tests/emulators/docker-compose.yml`.

# Real services

| Adapter             | Provider id | Javascript SDK        | Real service           | remarks                                                    |
| ------------------- | ----------- | --------------------- | ---------------------- | ---------------------------------------------------------- |
| AdapterLocal        | `local`     | none                  | filesystem             |                                                            |
| AdapterAmazonS3     | `aws`       | @aws-sdk/client-s3    | Amazon AWS             |                                                            |
| AdapterS3           | `s3`        | @aws-sdk/client-s3    | Amazon AWS             |                                                            |
| AdapterBackblazeS3  | `b2-s3`     | @aws-sdk/client-s3    | Backblaze B2           |                                                            |
| AdapterCloudflareS3 | `r2`        | @aws-sdk/client-s3    | Cloudflare R2          |                                                            |
| AdapterCubbitS3     | `cubbit`    | @aws-sdk/client-s3    | Cubbit                 |                                                            |
| AdapterBackblazeB2  | `b2`        | backblaze-b2          | Backblaze B2           |                                                            |
| AdapterBackblazeB2F | `b2f`       | backblaze-b2          | Backblaze B2           | the functional example adapter, not published as a package |
| AdapterAzureBlob    | `azure`     | @azure/storage-blob   | Microsoft Blob Storage |                                                            |
| AdapterGoogleCloud  | `gs`        | @google-cloud/storage | Google Cloud Service   |                                                            |

Use the provider id in `TEST_PROVIDERS` and as `provider` in the workflow `.github/workflows/test-real-services.yml`.

# Config scenarios

Every way to log in is a scenario in `tests/helpers/scenarios.ts`, with an id like `azure:sas-token`. Every provider has a default scenario with a config object; Azure and Google Cloud have extra scenarios for their other ways to log in.

- The functional tests (`tests/api/*.test.ts`) run the default scenario of each provider.
- `tests/api/configScenarios.test.ts` runs a short smoke test (create a bucket, add and list a file, delete the bucket) for the other scenarios.
- `tests/unit/configString.test.ts` checks, without network, that config strings are parsed into the same config objects. That's why there are no scenarios with config strings.

`TEST_PROVIDERS` accepts provider ids and scenario ids; `TEST_PROVIDERS=azure:sas-token` runs all tests with that scenario. In the workflow `test-real-services.yml` use the `scenarios` input for this. A scenario whose env vars are missing is skipped (loose mode, the default), or fails with `TEST_STRICT=true` (strict mode, used in CI).

| Provider  | Emulator scenarios                            | Real service scenarios                                  |
| --------- | --------------------------------------------- | ------------------------------------------------------- |
| `local`   | **default**                                   | **default**                                             |
| S3 family | **default**                                   | **default**                                             |
| `minio`   | **default**                                   | none                                                    |
| `b2`      | none                                          | **default**                                             |
| `b2f`     | none                                          | b2f (no default)                                        |
| `azure`   | **connection-string**, account-key, sas-token | **account-key**, connection-string, sas-token, entra-id |
| `gs`      | **default**                                   | **adc**, key-file, credentials, auth-client             |

Default scenarios in bold; `b2f` has no default scenario, so it only runs in the smoke test, and runs all tests with `TEST_PROVIDERS=b2f`. The S3 family is `aws`, `s3`, `b2-s3`, `r2` and `cubbit` against the real services, plus `minio-s3` against the emulator.

MinIO (`minio` and `minio-s3`) is only tested against the Silo emulator. MinIO is software you run yourself, not a cloud service, and Silo is a fork of MinIO, so the emulator runs the same server software. The public demo server play.min.io was used before as the "real service", but its public credentials don't allow bucket policies or versioning, and anyone can delete its buckets.

If a test against the official MinIO is ever needed, for instance because Silo and MinIO drift apart: AIStor Free (`quay.io/minio/aistor/minio`) could run in a Docker container in the weekly workflow. It's limited to a single node and needs a license file, stored as a secret of the `real-services` environment; pull requests from forks have no access to secrets, so the pull request CI keeps using Silo.

# Possible communications

Besides their own service, these adapters can also communicate with Amazon AWS, albeit with some limitations. Always set `region` to a valid Amazon AWS region.

| Adapter             | Provider id | Javascript SDK     | Amazon AWS endpoint                    | Limitations with Amazon AWS                                                                                                       |
| ------------------- | ----------- | ------------------ | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| AdapterBackblazeS3  | `b2-s3`     | @aws-sdk/client-s3 | `endpoint: "https://s3.amazonaws.com"` | `getPublicURL` returns a `backblazeb2.com` URL                                                                                    |
| AdapterCloudflareS3 | `r2`        | @aws-sdk/client-s3 | `endpoint: "https://s3.amazonaws.com"` | `getPublicURL` returns an error instead of a URL                                                                                  |
| AdapterCubbitS3     | `cubbit`    | @aws-sdk/client-s3 | `endpoint: "https://s3.amazonaws.com"` | `getPublicURL` returns an error instead of a URL                                                                                  |
| AdapterMinioS3      | `minio-s3`  | @aws-sdk/client-s3 | `endpoint: "https://s3.amazonaws.com"` | `makeBucketPublic` skips the Public Access Block and presigned uploads send `ACL: public-read`; on a default AWS bucket both fail |
| AdapterMinio        | `minio`     | minio              | `endPoint: "s3.amazonaws.com"`         | none known                                                                                                                        |

Note the difference in the endpoint: the `@aws-sdk/client-s3` adapters need a full url including `https://`, the `minio` SDK (an S3 client as well) needs the host name only.

`AdapterAmazonS3` is the only S3 adapter where `endpoint` is optional; the others require it.
