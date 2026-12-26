# 3.1.0

- read [Upgrading from 3.0](https://github.com/sab-js/storage-abstraction/blob/main/changelog.md#upgrading-from-30) before updating from 3.0.x
- config urls: the provider is stored as `provider` instead of `type`
- config urls: values in the query string are URL decoded and may contain `=`; a username or password may contain `:` and `@`, and can be URL encoded (e.g. a `?` as `%3F`)
- `sizeOf`, `fileExists`, `getFileAsStream` and `removeFile` didn't find a file in a bucket with more than 1000 files
- `removeFile` returned no error if listing the files failed
- `createBucket` changed the options that you passed, and threw an exception instead of returning an error for some errors
- `fileExists` returns an error if the check fails, for instance because of a network error; before, it returned `false`
- `getPresignedUploadURL` threw an exception instead of returning an error if Backblaze returned no upload url
- `createBucket(options)` without a bucket name uses the options, for instance `{ public: true }`; before, they were ignored
- `createBucket()` without a bucket name also checks the name of the selected bucket
- `deleteBucket()` without a bucket name returns a message instead of an error if the selected bucket doesn't exist, like `deleteBucket(name)`
- the adapter copies the options that you pass, and the `params` of `addFile`, so it no longer changes your objects; `addFile` with `origPath` closes the file also if the upload fails
- `sizeOf` makes one request less: it asks for the size right away, and only checks if the file exists when that fails
- the option `checkIfBucketExists: false` also works for `sizeOf`, `fileExists`, `removeFile` and `getPresignedUploadURL`; `sizeOf`, `fileExists` and `removeFile` have a new optional argument `options` for it
- new config option `checkIfBucketExists: false`: skips the check if the bucket exists for all calls that work with files and for `listFiles`, a request less per call; a call can still pass its own `checkIfBucketExists` option
- requires Node.js 22 or newer (`engines` field)
- README: the examples use `provider` instead of `type`, corrected the name of the config interface (`AdapterConfigBackblazeB2`)

# 3.0.5

- first release published from GitHub Actions using npm trusted publishing, with provenance

# 3.0.4

- moved from `@tweedegolf/sab-adapter-backblaze-b2` to `@sab-js/adapter-backblaze-b2`; `@tweedegolf/sab-adapter-backblaze-b2` is deprecated
- the repository moved to https://github.com/sab-js/storage-abstraction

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

# 1.0.7

- include @deprecated functions

# 1.0.6

- implemented new API methods `bucketIsPublic`, `getPublicURL` and `getSignedURL`

# 1.0.5

- fix bug in selected bucket

# 1.0.3

- revert to v1 format of config URLs
- re-implement storing the selected bucket in local state
  - `selectBucket` and `geSelectedBucket`
  - also implemented as getter
    `storage.bucketName = "the-buck";` and setter `console.log(storage.bucketName);`
