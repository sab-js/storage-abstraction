# 3.1.0

- read [Upgrading from 3.0](https://github.com/sab-js/storage-abstraction/blob/main/changelog.md#upgrading-from-30) before updating from 3.0.x
- config urls: `"true"` and `"false"` in the query string become booleans (e.g. `forcePathStyle=false` was the string `"false"`, which counts as true) and `maxAttempts` becomes a number
- config urls: values in the query string are URL decoded and may contain `=`; a username or password may contain `:` and `@`, and can be URL encoded (e.g. a `?` as `%3F`)
- requires Node.js 22 or newer (`engines` field)
- README: the examples use `provider: Provider.R2` instead of `type: StorageType.S3` and `StorageType.BACKBLAZE_S3`, added missing commas

# 3.0.8

- first release published from GitHub Actions using npm trusted publishing, with provenance

# 3.0.7

- moved from `@tweedegolf/sab-adapter-cloudflare-s3` to `@sab-js/adapter-cloudflare-s3`; `@tweedegolf/sab-adapter-cloudflare-s3` is deprecated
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

- New adapter, start with version 3.0.0 to match other adapters, Storage and the API version
