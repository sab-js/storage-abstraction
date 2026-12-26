# 3.1.0

- read [Upgrading from 3.0](https://github.com/sab-js/storage-abstraction/blob/main/changelog.md#upgrading-from-30) before updating from 3.0.x
- for the options `keyFilename`, `keyFile` and `credentials` the adapter creates the auth client itself, because `google-auth-library` 11 has deprecated these options; this removes the deprecation warning
- `keyFilename`, `keyFile` and `credentials` only accept a service account key (`"type": "service_account"`, or no `type`, so `{ client_email, private_key }` works too); any other type of credential configuration, a missing key file or an invalid key results in a config error
- new option `authClient` for your own auth client from `google-auth-library`, e.g. for workload identity federation
- using more than one of `keyFilename`, `keyFile`, `credentials` and `authClient` results in a config error
- `getProvider()` returns `"gs"` instead of `"gcs"`; `Provider.GCS` is now an alias with the value `"gs"`, so comparisons with `Provider.GCS` keep working
- config urls: the provider is stored as `provider` instead of `type`
- config urls: values in the query string are URL decoded and may contain `=`; a username or password may contain `:` and `@`, and can be URL encoded (e.g. a `?` as `%3F`)
- added dependency `google-auth-library`
- the option `action` of `getPresignedUploadURL` couldn't be set: it was read from `version`, so any value resulted in an error
- `createBucket(options)` without a bucket name uses the options, for instance `{ public: true }`; before, they were ignored
- `createBucket()` without a bucket name also checks the name of the selected bucket
- `deleteBucket()` without a bucket name returns a message instead of an error if the selected bucket doesn't exist, like `deleteBucket(name)`
- the adapter copies the options that you pass, and the `params` of `addFile`, so it no longer changes your objects; `addFile` with `origPath` closes the file also if the upload fails
- `sizeOf` makes one request less: it asks for the size right away, and only checks if the file exists when that fails
- the option `checkIfBucketExists: false` also works for `sizeOf`, `fileExists`, `removeFile` and `getPresignedUploadURL`; `sizeOf`, `fileExists` and `removeFile` have a new optional argument `options` for it
- new config option `checkIfBucketExists: false`: skips the check if the bucket exists for all calls that work with files and for `listFiles`, a request less per call; a call can still pass its own `checkIfBucketExists` option
- `deleteBucket` failed on a bucket with versioning after a file had been removed or overwritten: the older versions stayed in the bucket; `deleteBucket` now removes them first (`clearBucket` keeps them)
- uses `@google-cloud/storage` 9 instead of 8, which replaces its HTTP layer (teeny-request) with gaxios: downloading a file no longer logs a `MaxListenersExceededWarning`; see Upgrading from 3.0 if you use the service client directly or connect to an emulator
- requires Node.js 22 or newer (`engines` field)
- README: new section about authentication, the examples use Application Default Credentials, fixed the config url examples and the names in the standalone example

# 3.0.6

- first release published from GitHub Actions using npm trusted publishing, with provenance

# 3.0.5

- moved from `@tweedegolf/sab-adapter-google-cloud` to `@sab-js/adapter-google-cloud`; `@tweedegolf/sab-adapter-google-cloud` is deprecated
- the repository moved to https://github.com/sab-js/storage-abstraction

# 3.0.4

- update to gcs 8.4.0

# 3.0.3

- update dependencies

# 3.0.2

- update dependencies

# 3.0.1

- added option `checkIfBucketExists` to the `addFile`, `addFileFromPath`, `addFileFromBuffer` and `addFileFromStream`

# 3.0.0

- version bump to match the version of Storage and the API
- removed support for versioning (wasn't implemented consistently anyway)
- removed `getFileAsURL`
- removed option `{allVersions: boolean}` for `removeFile`
- `removeFile` does not fail if the file doesn't exist
- `deleteBucket` does not fail if the bucket doesn't exist
- see also the [migration guide](https://github.com/sab-js/storage-abstraction/blob/main/docs/migration_to_api3.0.md)
- update @google-cloud-storage to 7.17.2

# 1.0.10

- include @deprecated functions

# 1.0.9

- update @google-cloud dependency to 7.17.1
- implemented new API methods `bucketIsPublic`, `getPublicURL` and `getSignedURL`

# 1.0.8

- fixed gcs signed url generation

# 1.0.7

- updated @google-cloud/storage to 7.11.1
- add support for optional key `useSignedUrl` in options object `getFileAsUrl`

# 1.0.6

- updated @google-cloud/storage to 7.9.0

# 1.0.5

- fix bug in selected bucket

# 1.0.3

- revert to v1 format of config URLs
- re-implement storing the selected bucket in local state
  - `selectBucket` and `geSelectedBucket`
  - also implemented as getter
    `storage.bucketName = "the-buck";` and setter `console.log(storage.bucketName);`
