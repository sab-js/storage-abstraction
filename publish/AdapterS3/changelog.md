# 3.1.0

- read [Upgrading from 3.0](https://github.com/sab-js/storage-abstraction/blob/main/changelog.md#upgrading-from-30) before updating from 3.0.x
- config urls: `"true"` and `"false"` in the query string become booleans (e.g. `forcePathStyle=false` was the string `"false"`, which counts as true) and `maxAttempts` becomes a number
- provider aliases are resolved, e.g. `cloudflare` becomes `r2`
- config urls: values in the query string are URL decoded and may contain `=`; a username or password may contain `:` and `@`, and can be URL encoded (e.g. a `?` as `%3F`)
- removed leftover `console.log` calls; `getPresignedUploadURL` printed the provider on every call
- `createBucket(options)` without a bucket name uses the options, for instance `{ public: true }`; before, they were ignored
- `createBucket()` without a bucket name also checks the name of the selected bucket
- `deleteBucket()` without a bucket name returns a message instead of an error if the selected bucket doesn't exist, like `deleteBucket(name)`
- the adapter copies the options that you pass, and the `params` of `addFile`, so it no longer changes your objects; `addFile` with `origPath` closes the file also if the upload fails
- `sizeOf` makes one request less: it asks for the size right away, and only checks if the file exists when that fails
- the option `checkIfBucketExists: false` also works for `sizeOf`, `fileExists`, `removeFile` and `getPresignedUploadURL`; `sizeOf`, `fileExists` and `removeFile` have a new optional argument `options` for it
- new config option `checkIfBucketExists: false`: skips the check if the bucket exists for all calls that work with files and for `listFiles`, a request less per call; a call can still pass its own `checkIfBucketExists` option
- with the provider `b2-s3`: `deleteBucket` failed with "Cannot delete non-empty bucket" on Backblaze B2 after a file had been removed: `clearBucket` deleted the versions of the files but not the delete markers that removing a file leaves behind; it also only read the first 1000 versions
- `deleteBucket` failed on a bucket with versioning after a file had been removed or overwritten: the older versions and the delete markers stayed in the bucket; `deleteBucket` now removes them first (`clearBucket` keeps them)
- the adapter extends `AdapterAmazonS3` and only differs from it in its provider; its own implementation, with branches for Cloudflare R2, Cubbit and the S3 APIs of Backblaze B2 and MinIO, is removed: for these services use their own adapter (see Upgrading from 3.0)
- through this: `listFiles` returned at most 1000 files and `clearBucket` only removed the first 1000; `getPublicURL` checked twice if the bucket is public
- `getPublicURL` with an `endpoint` in the config returns a url of that service instead of an Amazon S3 url: `endpoint/bucket/file` with `forcePathStyle`, otherwise `bucket.host/file`
- the package contains `AdapterAmazonS3`
- requires Node.js 22 or newer (`engines` field)
- README: the examples use `provider` and `Provider` instead of `type` and `StorageType`, added missing commas

# 3.0.8

- first release published from GitHub Actions using npm trusted publishing, with provenance

# 3.0.7

- moved from `@tweedegolf/sab-adapter-s3` to `@sab-js/adapter-s3`; `@tweedegolf/sab-adapter-s3` is deprecated
- the repository moved to https://github.com/sab-js/storage-abstraction

# 3.0.6

- update dependencies

# 3.0.5

- update dependencies

# 3.0.4

- update dependencies

# 3.0.3

- added option `checkIfBucketExists` to the `addFile`, `addFileFromPath`, `addFileFromBuffer` and `addFileFromStream`
- update @aws-sdk to 3.917.0

# 3.0.0

- version bump to match the version of Storage and the API
- removed support for versioning (wasn't implemented consistently anyway)
- removed `getFileAsURL`
- removed option `{allVersions: boolean}` for `removeFile`
- `removeFile` does not fail if the file doesn't exist
- `deleteBucket` does not fail if the bucket doesn't exist
- see also the [migration guide](https://github.com/sab-js/storage-abstraction/blob/main/docs/migration_to_api3.0.md)
- update @aws-sdk to 3.913.0

# 1.0.18

- update @aws-sdk to 3.888.0
- add check: if you use the Amazon adapter to connect to Cloudflare R2 `getFileAsUrl`, `addFileFromPath`, `addFileFromBuffer` and `addFileFromStream` return a signed url regardless whether `useSignedURL` is false or true. See [issue #72](https://github.com/sab-js/storage-abstraction/issues/72).
- implemented new API methods `bucketIsPublic`, `getPublicURL` and `getSignedURL`

# 1.0.17

- add support for optional key `useSignedUrl` in options object `getFileAsUrl`

# 1.0.16

- updated @aws-sdk to 3.582.0

# 1.0.15

- updated @aws-sdk to 3.550.0

# 1.0.14

- fix for issue #60
- updated @aws-sdk to 3.525.0

# 1.0.13

- improved error logging

# 1.0.12

- fix bug in selected bucket

# 1.0.10

- revert to v1 format of config URLs
- re-implement storing the selected bucket in local state
  - `selectBucket` and `geSelectedBucket`
  - also implemented as getter
    `storage.bucketName = "the-buck";` and setter `console.log(storage.bucketName);`
- update @aws-sdk/client-s3 to 3.503.1
