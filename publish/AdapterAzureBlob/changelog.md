# 3.1.0

- read [Upgrading from 3.0](https://github.com/sab-js/storage-abstraction/blob/main/changelog.md#upgrading-from-30) before updating from 3.0.x
- `listFiles` ignored `numFiles`
- `clearBucket` didn't remove files in subdirectories; it also works on storage accounts with a hierarchical namespace (Data Lake Storage Gen2), where a directory can only be deleted when it's empty
- on storage accounts with a hierarchical namespace, `listFiles` also returned the directories, as files of 0 bytes
- on storage accounts with a hierarchical namespace, `fileExists` returned `true` and `sizeOf` returned 0 for a directory; now `fileExists` returns `false` and `sizeOf` an error, like for a file that doesn't exist
- config urls: a connection string (`connectionString`) and a SAS token (`sasToken`, URL encoded because it contains `&`) can be passed in the query string
- config urls: values in the query string are URL decoded and may contain `=`; a username or password may contain `:` and `@`, and can be URL encoded (e.g. a `?` as `%3F`)
- `createBucket(options)` without a bucket name uses the options, for instance `{ public: true }`; before, they were ignored
- `createBucket()` without a bucket name also checks the name of the selected bucket
- `deleteBucket()` without a bucket name returns a message instead of an error if the selected bucket doesn't exist, like `deleteBucket(name)`
- the adapter copies the options that you pass, and the `params` of `addFile`, so it no longer changes your objects; `addFile` with `origPath` closes the file also if the upload fails
- `addFileFromBuffer` (and `addFile` with a buffer) uploads a buffer of up to 256 MB in one request instead of two
- `sizeOf` makes one request less: it asks for the size right away, and only checks if the file exists when that fails
- the option `checkIfBucketExists: false` also works for `sizeOf`, `fileExists`, `removeFile` and `getPresignedUploadURL`; `sizeOf`, `fileExists` and `removeFile` have a new optional argument `options` for it
- new config option `checkIfBucketExists: false`: skips the check if the bucket exists for all calls that work with files and for `listFiles`, a request less per call; a call can still pass its own `checkIfBucketExists` option
- requires Node.js 22 or newer (`engines` field)
- README: the examples use `provider` instead of `type`, corrected the name of the config interface (`AdapterConfigAzureBlob`); explains all ways to log in passwordless and the data role the identity needs

# 3.0.6

- first release published from GitHub Actions using npm trusted publishing, with provenance

# 3.0.5

- moved from `@tweedegolf/sab-adapter-azure-blob` to `@sab-js/adapter-azure-blob`; `@tweedegolf/sab-adapter-azure-blob` is deprecated
- the repository moved to https://github.com/sab-js/storage-abstraction

# 3.0.4

- update dependencies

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
- update dependencies

# 1.0.9

- include @deprecated functions

# 1.0.8

- update @azure dependencies
- implemented new API methods `bucketIsPublic`, `getPublicURL` and `getSignedURL`

# 1.0.7

- add support for optional config option `blobDomain`

# 1.0.6

- add support for optional key `useSignedUrl` in options object `getFileAsUrl`

# 1.0.5

- fix bug in selected bucket

# 1.0.3

- revert to v1 format of config URLs
- re-implement storing the selected bucket in local state
  - `selectBucket` and `geSelectedBucket`
  - also implemented as getter
    `storage.bucketName = "the-buck";` and setter `console.log(storage.bucketName);`
- fix dependencies
