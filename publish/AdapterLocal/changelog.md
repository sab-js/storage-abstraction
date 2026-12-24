# 3.1.0

- read [Upgrading from 3.0](https://github.com/sab-js/storage-abstraction/blob/main/changelog.md#upgrading-from-30) before updating from 3.0.x
- `listFiles` ignored `numFiles`
- `clearBucket` also removed the bucket itself; now it only removes the files and folders in the bucket
- `fileExists` returned `true` and `sizeOf` the size of the directory entry for a directory; now `fileExists` returns `false` and `sizeOf` an error, like for a file that doesn't exist
- the option `mode` was ignored, the mode was always `0o777`; an invalid mode still falls back to `0o777`
- config urls: the provider is stored as `provider` instead of `type`
- config urls: values in the query string are URL decoded and may contain `=`; a username or password may contain `:` and `@`, and can be URL encoded (e.g. a `?` as `%3F`)
- `createBucket(options)` without a bucket name uses the options, for instance `{ public: true }`; before, they were ignored
- `createBucket()` without a bucket name also checks the name of the selected bucket
- `deleteBucket()` without a bucket name returns a message instead of an error if the selected bucket doesn't exist, like `deleteBucket(name)`
- the adapter copies the options that you pass, and the `params` of `addFile`, so it no longer changes your objects; `addFile` with `origPath` closes the file also if the upload fails
- `sizeOf` makes one request less: it asks for the size right away, and only checks if the file exists when that fails
- the option `checkIfBucketExists: false` also works for `sizeOf`, `fileExists`, `removeFile` and `getPresignedUploadURL`; `sizeOf`, `fileExists` and `removeFile` have a new optional argument `options` for it
- new config option `checkIfBucketExists: false`: skips the check if the bucket exists for all calls that work with files and for `listFiles`, a request less per call; a call can still pass its own `checkIfBucketExists` option
- requires Node.js 22 or newer (`engines` field)
- README: the examples use `provider` instead of `type`

# 3.0.5

- update `glob` to 14 (and `rimraf` to 6.1.4, which also uses `glob` 14) for CVE-2026-118773 in glob and CVE-2026-118764 in minimatch (#105, @jracabado)

# 3.0.4

- first release published from GitHub Actions using npm trusted publishing, with provenance

# 3.0.3

- moved from `@tweedegolf/sab-adapter-local` to `@sab-js/adapter-local`; `@tweedegolf/sab-adapter-local` is deprecated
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

# 1.0.9

- include @deprecated functions

# 1.0.8

- update glob to 11.0.3
- update rimraf to 6.0.1
- implemented new API methods `bucketIsPublic`, `getPublicURL` and `getSignedURL`

# 1.0.7

- add support for urls (paths) without containing directory (credits: https://github.com/tesirm99)

# 1.0.6

- small cosmetic code changes (no change in functionality)
- updated glob to 10.3.12

# 1.0.5

- fix bug in selected bucket

# 1.0.3

- revert to v1 format of config URLs
- re-implement storing the selected bucket in local state
  - `selectBucket` and `geSelectedBucket`
  - also implemented as getter
    `storage.bucketName = "the-buck";` and setter `console.log(storage.bucketName);`
