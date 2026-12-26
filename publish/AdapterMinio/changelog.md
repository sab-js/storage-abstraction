# 3.1.0

- read [Upgrading from 3.0](https://github.com/sab-js/storage-abstraction/blob/main/changelog.md#upgrading-from-30) before updating from 3.0.x
- `listFiles` ignored `numFiles`
- `getPublicURL` always returned an https url, also if `useSSL` is `false`
- config urls: the query parameters `port`, `useSSL` and `region` were ignored, only `endPoint` was used
- config urls: the provider is stored as `provider` instead of `type`
- config urls: values in the query string are URL decoded and may contain `=`; a username or password may contain `:` and `@`, and can be URL encoded (e.g. a `?` as `%3F`)
- `createBucket(options)` without a bucket name uses the options, for instance `{ public: true }`; before, they were ignored
- `createBucket()` without a bucket name also checks the name of the selected bucket
- `deleteBucket()` without a bucket name returns a message instead of an error if the selected bucket doesn't exist, like `deleteBucket(name)`
- the adapter copies the options that you pass, and the `params` of `addFile`, so it no longer changes your objects; `addFile` with `origPath` closes the file also if the upload fails
- `sizeOf` makes one request less: it asks for the size right away, and only checks if the file exists when that fails
- the option `checkIfBucketExists: false` also works for `sizeOf`, `fileExists`, `removeFile` and `getPresignedUploadURL`; `sizeOf`, `fileExists` and `removeFile` have a new optional argument `options` for it
- new config option `checkIfBucketExists: false`: skips the check if the bucket exists for all calls that work with files and for `listFiles`, a request less per call; a call can still pass its own `checkIfBucketExists` option
- `deleteBucket` failed on a bucket with versioning after a file had been removed or overwritten: the older versions and the delete markers stayed in the bucket; `deleteBucket` now removes them first (`clearBucket` keeps them)
- requires Node.js 22 or newer (`engines` field)
- README: the examples use `provider` instead of `type`, fixed syntax errors in the examples

# 3.0.4

- first release published from GitHub Actions using npm trusted publishing, with provenance

# 3.0.3

- moved from `@tweedegolf/sab-adapter-minio` to `@sab-js/adapter-minio`; `@tweedegolf/sab-adapter-minio` is deprecated
- the repository moved to https://github.com/sab-js/storage-abstraction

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

# 1.0.12

- include @deprecated functions

# 1.0.11

- update minio npm package to 8.0.6
- implemented new API methods `bucketIsPublic`, `getPublicURL` and `getSignedURL`

# 1.0.10

- update minio npm package to 8.0.0
- add support for optional key `useSignedUrl` in options object `getFileAsUrl`

# 1.0.9

- fix bug in selected bucket

# 1.0.7

- revert to v1 format of config URLs
- re-implement storing the selected bucket in local state
  - `selectBucket` and `geSelectedBucket`
  - also implemented as getter
    `storage.bucketName = "the-buck";` and setter `console.log(storage.bucketName);`
