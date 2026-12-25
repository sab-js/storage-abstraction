# 3.1.0

- read [Upgrading from 3.0](https://github.com/sab-js/storage-abstraction/blob/main/changelog.md#upgrading-from-30) before updating from 3.0.x
- config urls: `"true"` and `"false"` in the query string become booleans (e.g. `forcePathStyle=false` was the string `"false"`, which counts as true) and `maxAttempts` becomes a number
- config urls: values in the query string are URL decoded and may contain `=`; a username or password may contain `:` and `@`, and can be URL encoded (e.g. a `?` as `%3F`)
- `createBucket(options)` without a bucket name uses the options, for instance `{ public: true }`; before, they were ignored
- `createBucket()` without a bucket name also checks the name of the selected bucket
- `deleteBucket()` without a bucket name returns a message instead of an error if the selected bucket doesn't exist, like `deleteBucket(name)`
- the adapter copies the options that you pass, and the `params` of `addFile`, so it no longer changes your objects; `addFile` with `origPath` closes the file also if the upload fails
- `sizeOf` makes one request less: it asks for the size right away, and only checks if the file exists when that fails
- the option `checkIfBucketExists: false` also works for `sizeOf`, `fileExists`, `removeFile` and `getPresignedUploadURL`; `sizeOf`, `fileExists` and `removeFile` have a new optional argument `options` for it
- new config option `checkIfBucketExists: false`: skips the check if the bucket exists for all calls that work with files and for `listFiles`, a request less per call; a call can still pass its own `checkIfBucketExists` option
- `deleteBucket` failed with "Cannot delete non-empty bucket" on Backblaze B2 after a file had been removed: `clearBucket` deleted the versions of the files but not the delete markers that removing a file leaves behind; it also only read the first 1000 versions
- requires Node.js 22 or newer (`engines` field)
- README: the examples use `provider: Provider.B2_S3` instead of `type: StorageType.BACKBLAZE_B2`, added missing commas

# 3.0.6

- first release published from GitHub Actions using npm trusted publishing, with provenance

# 3.0.5

- moved from `@tweedegolf/sab-adapter-backblaze-s3` to `@sab-js/adapter-backblaze-s3`; `@tweedegolf/sab-adapter-backblaze-s3` is deprecated
- the repository moved to https://github.com/sab-js/storage-abstraction

# 3.0.4

- update dependencies

# 3.0.3

- update dependencies

# 3.0.2

- update dependencies

# 3.0.1

- added option `checkIfBucketExists` to the `addFile`, `addFileFromPath`, `addFileFromBuffer` and `addFileFromStream`
- update @aws-sdk to 3.917.0

# 3.0.0

- New adapter, start with version 3.0.0 to match other adapters, Storage and the API version
