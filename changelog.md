# Changelog

Since version 3.0 every package in the `publish` folder has its own version and changelog. This file gives an overview per release and lists the changes to the repository itself, like the tests and the build scripts. For the details of a package, see its changelog:

| Package                         | Version |                                                       |
| ------------------------------- | ------- | ----------------------------------------------------- |
| `@sab-js/storage-abstraction`   | 3.1.0   | [changelog](publish/Storage/changelog.md)             |
| `@sab-js/adapter-local`         | 3.1.0   | [changelog](publish/AdapterLocal/changelog.md)        |
| `@sab-js/adapter-amazon-s3`     | 3.1.0   | [changelog](publish/AdapterAmazonS3/changelog.md)     |
| `@sab-js/adapter-s3`            | 3.1.0   | [changelog](publish/AdapterS3/changelog.md)           |
| `@sab-js/adapter-backblaze-s3`  | 3.1.0   | [changelog](publish/AdapterBackblazeS3/changelog.md)  |
| `@sab-js/adapter-cloudflare-s3` | 3.1.0   | [changelog](publish/AdapterCloudflareS3/changelog.md) |
| `@sab-js/adapter-cubbit-s3`     | 3.1.0   | [changelog](publish/AdapterCubbitS3/changelog.md)     |
| `@sab-js/adapter-minio-s3`      | 3.1.0   | [changelog](publish/AdapterMinioS3/changelog.md)      |
| `@sab-js/adapter-minio`         | 3.1.0   | [changelog](publish/AdapterMinio/changelog.md)        |
| `@sab-js/adapter-backblaze-b2`  | 3.1.0   | [changelog](publish/AdapterBackblazeB2/changelog.md)  |
| `@sab-js/adapter-azure-blob`    | 3.1.0   | [changelog](publish/AdapterAzureBlob/changelog.md)    |
| `@sab-js/adapter-google-cloud`  | 3.1.0   | [changelog](publish/AdapterGoogleCloud/changelog.md)  |

## 3.1.0

### Upgrading from 3.0

The API hasn't changed, but some fixes change the behaviour of existing code. Update all packages together: `Provider` comes from the Storage package and `getProvider()` from the adapter, so with mixed versions the Google Cloud value can differ (see below).

- **Node.js**: all packages require Node.js 22 or newer. npm only warns by default, but the installation fails with `engine-strict` and in some pnpm and Yarn setups.
- **Google Cloud: `getProvider()` returns `"gs"` instead of `"gcs"`**. Compare with `Provider.GS` or `Provider.GCS` (both `"gs"` now) instead of the string `"gcs"`.
- **Google Cloud: `@google-cloud/storage` 9**. The adapter uses version 9 instead of 8.
  - If you use the service client (`getServiceClient()`) directly, read the [migration guide](https://github.com/googleapis/google-cloud-node/blob/main/handwritten/storage/MIGRATION.md) of `@google-cloud/storage`: for instance `ApiError` is replaced by `GaxiosError`, and response headers are `Headers` objects.
  - Version 9 also authenticates the requests to an emulator (`apiEndpoint` or `STORAGE_EMULATOR_HOST`); without credentials they fail with "Could not load the default credentials". For an emulator that doesn't check the token, like fake-gcs-server, pass an `authClient` with a dummy token, e.g. an `OAuth2Client` from `google-auth-library` with `setCredentials({ access_token: "emulator" })`.
- **Google Cloud: credentials**
  - `keyFilename`, `keyFile` and `credentials` only accept a service account key (a key without `type` counts as one); other credential types (e.g. `authorized_user` from `gcloud auth application-default login`, or `external_account`) result in a config error. Use Application Default Credentials, or pass your own client as `authClient`.
  - using more than one of `keyFilename`, `keyFile`, `credentials` and `authClient` results in a config error
  - a key file that doesn't exist or can't be read results in a config error when the Storage is created, instead of an error at the first request
- **MinIO**: in a config url `port`, `useSSL` and `region` were ignored, the adapter always connected over SSL on port 443. Check that these parameters are correct, or remove them.
- **S3 adapters**: in a config url `"true"` and `"false"` become booleans. `forcePathStyle=false` used to be the string `"false"`, which counts as true, so path style urls were used anyway; now virtual-hosted style urls are used.
- **Local**: the option `mode` was ignored and directories always got mode `0o777`; now the configured mode is used.
- **Local, MinIO and Azure: `listFiles`** returns at most `numFiles` files, like the other adapters. Without `numFiles` that is at most 10,000 files; before, these adapters always returned all files.
- **All adapters: `createBucket(options)`** without a bucket name uses the options, for instance `{ public: true }`; before, they were ignored and the selected bucket was created with the default settings. `createBucket()` also checks the name of the selected bucket, like a name that you pass.
- **All adapters: `deleteBucket()`** without a bucket name returns a message as `value` if the selected bucket doesn't exist, like `deleteBucket(name)` does; before, it returned an error.
- **Backblaze B2: `fileExists`** returns an error if the check itself fails, for instance because of a network error; before, it returned `false`.
- **`AdapterS3` (provider `s3`) is only for Amazon S3 and other S3 compatible services without an adapter of their own**. It now extends `AdapterAmazonS3`. If you create an `AdapterS3` yourself with the provider `r2`, `cubbit`, `b2-s3` or `minio-s3`, use the adapter of that service instead: `AdapterCloudflareS3`, `AdapterCubbitS3`, `AdapterBackblazeS3` or `AdapterMinioS3`. Through the Storage, with `provider: "s3"`, nothing changes.
- **Local, and Azure with a hierarchical namespace: a directory isn't a file**. `fileExists` returns `false` for the name of a directory, and `sizeOf` returns an error, like for a file that doesn't exist; before, `fileExists` returned `true`. Other providers already returned `false`, because there a directory is only a common prefix of file names.
- **`storage.config` of a config url**: the local, MinIO, Google Cloud and Backblaze B2 adapters store the provider as `provider` instead of `type`.
- **Config urls**: the values in the query string, the username and the password are URL decoded, e.g. `%2F` becomes `/`. A password may contain `:`, so in `key:secret:9000@bucket` the password is now `secret:9000` instead of `secret`. No adapter uses a port in that place; the MinIO adapter reads the port from the query string (`?port=9000`).

### Packages

All packages have version 3.1.0 and require Node.js 22 or newer. Highlights, see the changelogs of the packages for all changes:

- Google Cloud: for `keyFilename`, `keyFile` and `credentials` the adapter creates the auth client itself, because `google-auth-library` 11 has deprecated these options; they only accept a service account key. New option `authClient`. `getProvider()` returns `"gs"` instead of `"gcs"`
- Storage: provider aliases (`gcs`, `backblaze`, `backblaze-s3`, `cloudflare`) are resolved to their canonical value; loading functional adapters works again
- Local: the option `mode` was ignored; `clearBucket` also removed the bucket itself
- MinIO: the query parameters `port`, `useSSL` and `region` of a config url were ignored; `getPublicURL` always returned an https url
- S3 adapters: `"true"`, `"false"` and `maxAttempts` in a config url are converted to booleans and a number
- Azure: a connection string and a SAS token can be passed in a config url; `clearBucket` didn't remove files in subdirectories; on storage accounts with a hierarchical namespace, `listFiles` also returned the directories
- Local, MinIO and Azure: `listFiles` ignored `numFiles`
- all adapters: `createBucket(options)` without a bucket name uses the options; the adapters no longer change the options and the `params` that you pass
- Backblaze B2: `sizeOf`, `fileExists`, `getFileAsStream` and `removeFile` didn't find a file in a bucket with more than 1000 files
- Backblaze B2 with the S3 API (`b2-s3`): `deleteBucket` failed with "Cannot delete non-empty bucket" after a file had been removed
- S3: `AdapterS3` extends `AdapterAmazonS3`, which fixes `listFiles` and `clearBucket` with more than 1000 files; `getPublicURL` with an `endpoint` returns a url of that service
- Amazon S3: `createBucket` with `{ public: true }` failed with "Policy has invalid resource"
- Amazon S3, Cubbit, MinIO and Google Cloud: `deleteBucket` failed on a bucket with versioning after a file had been removed or overwritten; it now removes the older versions first, `clearBucket` keeps them
- all adapters: new config option `checkIfBucketExists: false`, which skips the bucket check for all calls that work with files
- all adapters: fewer requests; `sizeOf` makes one request less, and `checkIfBucketExists: false` also works for `sizeOf`, `fileExists`, `removeFile` and `getPresignedUploadURL`; Azure uploads a buffer in one request
- Google Cloud: the option `action` of `getPresignedUploadURL` couldn't be set
- all adapters: fixes in parsing config urls; the provider is stored as `provider` instead of `type`

### Repository

- the tests use the Node.js test runner instead of Jasmine; they run against local emulators in Docker (on every pull request) and against the real services (weekly)
- config scenarios: the tests cover every way to log in, e.g. a SAS token for Azure or Application Default Credentials for Google Cloud
- unit tests for parsing config urls, for the Google Cloud credentials (including signing urls) and for parsing the arguments of the API methods
- tests for every API method, and scenario tests: the life of a file, the selected bucket, special file names, many files and a public bucket
- tests for uploading with a presigned upload url (per provider), for expired signed and presigned upload urls and for `checkIfBucketExists: false`
- the old tests in `tests_old` are removed
- MinIO (`minio` and `minio-s3`) is only tested against the Silo emulator, a fork of MinIO; the public demo server play.min.io is no longer used, its public credentials don't allow bucket policies or versioning
- `npm test` runs the test files one at a time, like the weekly workflow: in parallel some services refuse requests
- the arguments of the API methods are parsed in `src/arguments.ts`, which every adapter package contains
- the functional Backblaze B2 adapter (`src/AdapterBackblazeB2F.ts`, provider `b2f`) is a complete example of an adapter without classes; it isn't published as a package, the test scenario `b2f` runs the tests with it (`TEST_PROVIDERS=b2f`)
- `npm run check-packages` checks that every package contains all files it imports and declares all its dependencies; runs in CI and before publishing
- the publish workflow only publishes from `main`
- the build scripts moved to the `scripts` folder; `CONTRIBUTING.md` explains how to add an adapter and how to run the tests; other documentation moved to the `docs` folder

## 3.0.0 and earlier

Up to version 3.0.0 this changelog covered the whole library. From 3.0.0 down, the changelog of `@sab-js/storage-abstraction` contains the same history, except for the versions before 1.5.6.

### 3.0.0

- removed `getFileAsURL`
- removed option `{allVersions: boolean}` for `removeFile`
- removed support for versioning (wasn't implemented consistently anyway)
- see also the [migration guide](https://github.com/sab-js/storage-abstraction/blob/main/docs/migration_to_api3.0.md)

### 2.2.1

- export @deprecated methods

### 2.2.0

- updated dependencies of adapters
- deprecated `getFileAsURL`
- added `getPublicURL` and `getSignedURL`
- added `bucketIsPublic` (does not work for CloudFlare and Cubbit)
- added extra key to the options object of all `addFile` functions: `useSignedURL` (boolean) &rarr; returns the presigned url instead of the public url when set to `true`
- added extra key to the options object of `createBucket`: `public` (boolean) &rarr; creates a public bucket when set to `true`
- you can call `createBucket` without providing a bucket name. If a bucket name is selected, either in the initialization configuration of by setting one using `setSelectedBucket`, a bucket with that name will be created. If the selected bucket is null, an error will be returned.
- fix: if you delete the selected bucket, the selected bucket will be set to `null`

### 2.1.6

- updated Google AzureBlob adapter to 1.0.7

### 2.1.5

- updated Google Cloud adapter to 1.0.8

### 2.1.4

- updated dependencies
- remarkable dependency autolinker set to "^4.0.0"

### 2.1.3

- updated dependencies

### 2.1.2

- updated dependencies
- fixed test scripts
- fix for type error in @types/glob

### 2.1.1

- fix issue with optional `bucketName` argument

### 2.1.0

- reverted to v1 of the configuration URLs (with some improvements)
- re-implemented storing the selected bucket in local state

### 2.0.0

- Complete overhaul of the API. If you are using API 1.x please read the [migration document](https://github.com/sab-js/storage-abstraction/blob/main/docs/migration_to_api2.1.md)

### 1.5.6

- removed unnecessary call to getMetaData in GCS adapter
- removed @ramda/zip dependency

### 1.5.5

- changed Backblaze B2 service client dependency to a [fork](https://www.npmjs.com/package/@nichoth/backblaze-b2) that fixes the long standing Axios security issue &rarr; all credits: [nichoth](https://github.com/nichoth)

### 1.5.4

- added `getFileAsURL` to Amazon S3 adapter &rarr; all credits: [DennisSnijder](https://github.com/DennisSnijder)

### 1.5.3

- fix for issue #48 &rarr; all credits: [Pezmc](https://github.com/Pezmc)

### 1.4.7 - 1.5.2

- Added support for Azure &rarr; all credits: [tesirm99](https://github.com/tesirm99)
- Upgrade all packages
- Fixed numerous async errors
- AdapterAmazonS3: use `s3-request-presigner` to create links to objects
- AdapterAmazonS3: added support for S3 compatible storages (tested with Cloudflare R2 and Backblaze S3)
- AdapterLocal now treats values without prefix passed to `mode` as decimal number instead of octal numbers
- AdapterLocal: if you pass the config as an object and you don't provide a value for `bucketName`, the bucketName will no longer be set to the last folder of the value you provide for `directory`. In other words: if you want to set a value for `bucketName` you have to add it specifically to the config object.

### 1.4.5

- Remove option 'slug' in config: this makes the user responsible for choosing a valid bucket name.
- Add `options` to `createBucket`.
- Add `options` to `addFileFromPath`, `addFileFromBuffer` and `addFileFromReadable`.
- Add `skipCheck` to configuration object and made all keys optional
- Return public url after a file has been successfully added to a bucket

### 1.4.4

- use '@aws-sdk/client-s3' instead of 'aws-sdk'
- eslint fixes

### 1.4.3

- Removed `await-to-js` dependency in local storage adapter

### 1.4.2

- Added `ConfigAmazonS3`, `ConfigBackblazeB2`, `ConfigGoogleCloud` and `ConfigLocal` to exported types
- Removed `await-to-js` dependency

### 1.4.1

- Added `AdapterConfig` to exported types

### 1.4.0

- Changed the name of the 'functional classes' from Storage to Adapter, e.g. `StorageAmazonS3` became `AdapterAmazonS3`
- Replaced `introspect()` by `getConfiguration():AdapterConfig` and `getType():string`
- Added adapter class for BackBlaze B2
- Made configuration more generic and extensible
- Removed option to create a new Storage without configuration (StorageLocal)
- Added default storage options that can be overruled or extended by the config object or url
- Made slugify optional and turned it off by default for StorageLocal
- Added API method `fileExists():Promise<boolean>`
- In the configuration object or string non-existent keys or invalid values are no longer filtered out: it is the programmer's responsibility to provide valid options
- If no bucket name is provided the bucket name will always be an empty string "", not `undefined` or `null`. Also when no bucket is selected `bucketName` will be "".
- Adapter modules are only loaded when needed (using `require`)
- Removed options from both configuration and adapters.
- Formalized return values

### 1.3.1

- Removed sloppy code: parsing and validation of configuration is now done in one [place](https://github.com/sab-js/storage-abstraction/blob/main/src/util.ts).
- Removed jasmine-ts dependency

### 1.3.0

- Removed `getFileByteRangeAsReadable` and merged the functionality in `getFileAsReadable` by adding a range parameter `{start: number, end: number}`
- Removed the option to instantiate a specific storage type directly; all instantiating must be done with `new Storage(config)`.
- Optimized `getFileAsReadable` for Google Cloud.
- Implemented `addFileFromReadable`, fixes [issue#2](https://github.com/sab-js/storage-abstraction/issues/2)
- Added configuration urls: all configuration options in a single string.
- When creating a local storage without specifying a directory, the directory where the process runs will be used (in earlier versions the os' tmp folder was used)
- When creating a local storage without specifying a bucket name, a directory named `local-bucket` will be created and used as selected bucket.
- When using `new Storage()` without configuration you create a local storage instance with the default configuration (as described in the 2 bullets above).
- Updated documentation.
- Updated dependency version.
- Added yarn.lock.
- Renamed 'functional classes' to 'adapter classes'

### 1.2.1

(Pull request #3)[https://github.com/sab-js/storage-abstraction/pull/3]

- Implemented `sizeOf`, `getFileByteRangeAsReadable`
- Improved AWS performance

### 1.1.16

(Pull request #1)[https://github.com/sab-js/storage-abstraction/pull/1]

- Expanded the S3 configuration options
