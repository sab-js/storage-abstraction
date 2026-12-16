# 3.1.0

- read [Upgrading from 3.0](https://github.com/sab-js/storage-abstraction/blob/main/changelog.md#upgrading-from-30) before updating from 3.0.x
- config urls: the provider is stored as `provider` instead of `type`
- config urls: values in the query string are URL decoded and may contain `=`; a username or password may contain `:` and `@`, and can be URL encoded (e.g. a `?` as `%3F`)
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
