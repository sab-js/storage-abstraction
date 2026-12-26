# <a name='storage-abstraction'></a>Storage Abstraction

[![ci](https://github.com/sab-js/storage-abstraction/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sab-js/storage-abstraction/actions/workflows/ci.yml)

> [!NOTE]
> As of version 3.0.5 the packages are published under the `@sab-js` scope; the `@tweedegolf` packages are deprecated. If you are upgrading, replace `@tweedegolf/storage-abstraction` with `@sab-js/storage-abstraction` and `@tweedegolf/sab-adapter-*` with `@sab-js/adapter-*`. Adapters that are still installed under their old name keep working for now, but log a deprecation warning.

Provides an abstraction layer for interacting with a storage; the storage can be on a local file system or in the cloud. Supported cloud storage providers are:

- Amazon S3
- Google Cloud
- Azure Blob
- MinIO (native and S3)
- Backblaze B2 (native and S3)
- CloudFlare R2 (S3)
- Cubbit (S3)

The storage abstraction API only supports basic storage operations (see [below](#adapter-api)) so the API can be cloud agnostic. This means that you can develop your application using local disk storage and then use for instance Google Cloud or Amazon S3 in your production environment without the need to change any code.

<img src="./sab-js-icon.svg" alt="Storage Abstraction logo" width="100"/>

## Table of contents

<!--start_toc-->

| Documentation                                                          | Adapter API                                     | Introspective API                               | Storage API                     |
| :--------------------------------------------------------------------- | :---------------------------------------------- | :---------------------------------------------- | :------------------------------ |
| [1. How it works](#how-it-works)                                       | [listBuckets](#listbuckets)                     | [getProvider](#getprovider)                     | [getAdapter](#getadapter)       |
| [2. Instantiate a storage](#instantiate-a-storage)                     | [listFiles](#listfiles)                         | [getConfiguration](#getconfiguration)           | [switchAdapter](#switchadapter) |
| &nbsp; [a. Configuration object](#configuration-object)                | [bucketIsPublic](#bucketispublic)               | [getConfigurationError](#getconfigurationerror) |
| &nbsp; [b. Configuration URL](#configuration-url)                      | [bucketExists](#bucketexists)                   | [getServiceClient](#getserviceclient)           |
| &nbsp; [c. How bucketName is used](#how-bucketname-is-used)            | [fileExists](#fileexists)                       | [getSelectedBucket](#getselectedbucket)         |
| [3. Adapters](#adapters)                                               | [createBucket](#createbucket)                   | [setSelectedBucket](#setselectedbucket)         |
| [4. Comparison with other libraries](#comparison-with-other-libraries) | [clearBucket](#clearbucket)                     |                                                 |
| [5. Contributing](#contributing)                                       | [deleteBucket](#deletebucket)                   |                                                 |
| [6. Example application](#example-application)                         | [addFile](#addfile)                             |                                                 |
| [7. Questions and requests](#questions-and-requests)                   | [addFileFromPath](#addfilefrompath)             |                                                 |
| &nbsp;                                                                 | [addFileFromBuffer](#addfilefrombuffer)         |                                                 |
| &nbsp;                                                                 | [addFileFromStream](#addfilefromstream)         |                                                 |
| &nbsp;                                                                 | [getPresignedUploadURL](#getPresignedUploadURL) |                                                 |
| &nbsp;                                                                 | [getPublicURL](#getpublicurl)                   |                                                 |
| &nbsp;                                                                 | [getSignedURL](#getsignedurl)                   |                                                 |
| &nbsp;                                                                 | [getFileAsStream](#getfileasstream)             |                                                 |
| &nbsp;                                                                 | [removeFile](#removefile)                       |                                                 |
| &nbsp;                                                                 | [sizeOf](#sizeof)                               |                                                 |

<!--end_toc-->

## How it works

A `Storage` instance is a thin wrapper around one of the available adapters. These adapters are available as separate packages on npm. This way your code base stays as slim as possible because you only have to add the adapter(s) that you need to your project.

The adapters itself are wrappers around the cloud storage provider specific client SDK's, e.g. the [AWS SDK](https://aws.amazon.com/sdk-for-javascript/).

List of available adapters:

- [Local file system](https://www.npmjs.com/package/@sab-js/adapter-local) `npm i @sab-js/adapter-local`
- [Amazon S3 (Amazon S3 and fully compatible)](https://www.npmjs.com/package/@sab-js/adapter-amazon-s3) `npm i @sab-js/adapter-amazon-s3`
- [Google cloud](https://www.npmjs.com/package/@sab-js/adapter-google-cloud) `npm i @sab-js/adapter-google-cloud`
- [Azure Blob](https://www.npmjs.com/package/@sab-js/adapter-azure-blob) `npm i @sab-js/adapter-azure-blob`
- [S3 (Amazon and Backblaze, Cloudflare, Cubbit and MinIO)](https://www.npmjs.com/package/@sab-js/adapter-s3) `npm i @sab-js/adapter-s3`
- [Backblaze B2 using native API](https://www.npmjs.com/package/@sab-js/adapter-backblaze-b2) `npm i @sab-js/adapter-backblaze-b2`
- [Backblaze B2 using S3 API](https://www.npmjs.com/package/@sab-js/adapter-backblaze-s3) `npm i @sab-js/adapter-backblaze-s3`
- [MinIO using native API](https://www.npmjs.com/package/@sab-js/adapter-minio) `npm i @sab-js/adapter-minio`
- [MinIO using S3 API](https://www.npmjs.com/package/@sab-js/adapter-minio-s3) `npm i @sab-js/adapter-minio-s3`
- [Cubbit](https://www.npmjs.com/package/@sab-js/adapter-cubbit-s3) `npm i @sab-js/adapter-cubbit-s3`
- [Cloudflare R2](https://www.npmjs.com/package/@sab-js/adapter-cloudflare-s3) `npm i @sab-js/adapter-cloudflare-s3`

It is important to know that `S3` and `Amazon S3` are different adapters; `Amazon S3` only supports Amazon S3 and strict compatible providers whereas `S3` supports Amazon S3 and the partial compatible providers Cubbit, Cloudflare, MinIO S3 and Backblaze S3. The latter adapter exists for historical reasons; originally we tried to create a single adapter for all S3 compatible providers but unfortunately the implementation of S3 differs quite across 'compatible' providers which led to a lot of if-else forking in the code making it hard to read and maintain.

Therefor we decided to write one adapter with a strict Amazon S3 implementation and then write a separate adapters for every S3 compatible provider, extending the Amazon S3 adapter and overriding methods that had to be implemented differently. So far this has lead to 4 new adapters that extend the strict Amazon S3 adapter:

- AdapterBackblazeS3
- AdapterCloudflareS3
- AdapterCubbitS3
- AdapterMinioS3

> [!NOTE]
> The adapter `AdapterS3` (provider `s3`) is for Amazon S3 and for services with an S3 compatible API that have no adapter of their own; pass the `endpoint` of the service in the config. Since version 3.1.0 it extends `AdapterAmazonS3` and only differs from it in its provider. Before, it had its own implementation that also handled Cloudflare R2, Cubbit and the S3 APIs of Backblaze B2 and MinIO; for these services, use their own adapter.

> [!NOTE]
> You might wonder why all adapter names starts with `sab-adapter`; sab is short for StorageABstraction. Sometimes we may refer to this library as sab or sablib.

When you create a `Storage` instance it creates an instance of an adapter based on the configuration object or url that you provide. Then all API calls to the `Storage` are forwarded to this adapter instance, below a code snippet of the `Storage` class that shows how `createBucket` is forwarded:

```typescript
// member function of class Storage
public async createBucket(name: string): Promise<ResultObject> {
  return this.adapter.createBucket(name);
}
```

The class `Storage` implements the interface `IAdapter` and this interface declares the complete API. Because all adapters have to implement this interface as well, either by extending `AbstractAdapter` or otherwise, all API calls on `Storage` can be directly forwarded to the adapters.

The adapter subsequently creates an instance of the cloud storage specific client and this instance handles the actual communication with the cloud service. For instance:

```typescript
// Amazon S3 adapter
private const _client = new S3Client();

// Azure Blob Storage adapter
private const _client = new BlobServiceClient();
```

Therefor, dependent on what definitions you use, this library could be seen as a wrapper or a shim.

## Instantiate a storage

```javascript
const s = new Storage(config);
```

When you create a new `Storage` instance the `config` argument is used to instantiate the right adapter. You can provide the `config` argument in 2 forms:

1. using a configuration object (js: `typeof === "object"` ts: `AdapterConfig`)
2. using a configuration URL (`typeof === "string"`)

Internally the configuration URL will be converted to a configuration object so any rule that applies to a configuration object applies to configuration URLs as well.

The configuration must at least specify a provider; the provider is used to determine which adapter should be created. Note that the adapters are not included in the Storage Abstraction package so you have to add them to you project's package.json before you can use them.

The value of the type is one of the enum members of `Provider`:

```typescript
export enum Provider {
  NONE = "none", // initial value for the abstract adapter, don't use this one
  LOCAL = "local", // adapter for local storage (ideal for testing)
  GS = "gs", // Google Cloud Storage
  GCS = "gs", // alias of GS
  S3 = "s3", // Amazon S3 and services with an S3 compatible API that have no adapter of their own
  AWS = "aws", // Amazon S3 or providers that are fully S3 compatible)
  AZURE = "azure", // Azure Storage Blob
  B2 = "b2", // BackBlaze B2 using native API with AdapterBackblazeB2
  BACKBLAZE = "b2", // alias of B2
  B2_S3 = "b2-s3", // Backblaze B2 using S3 API with AdapterAmazonS3
  BACKBLAZE_S3 = "b2-s3", // alias of B2_S3
  B2F = "b2f", // Backblaze B2 using native API with the functional example adapter, not published as a package
  MINIO = "minio", // Minio using native API with AdapterMinio
  MINIO_S3 = "minio-s3", // Minio using S3 API with AdapterAmazonS3
  CUBBIT = "cubbit", // Cubbit uses S3 API with AdapterAmazonS3
  R2 = "r2", // Cloudflare R2 uses S3 API with AdapterAmazonS3
  CLOUDFLARE = "r2", // alias of R2
}
```

The Storage instance is only interested in the provider so it checks if the provider is valid and then passes the rest of the configuration on to the adapter constructor. It is the responsibility of the adapter to perform further checks on the configuration. I.e. if all mandatory values are available such as credentials or an endpoint.

> [!NOTE]
> Some providers have an alias member, for instance `Provider.BACKBLAZE` is an alias of `Provider.B2`: both have the value `b2`, so `storage.getProvider() === Provider.BACKBLAZE` and `storage.getProvider() === Provider.B2` are equivalent. In a configuration object or url you can also use the alternative names `gcs`, `backblaze`, `backblaze-s3` and `cloudflare`; they are resolved to `gs`, `b2`, `b2-s3` and `r2` respectively.

> [!NOTE]
> Although there are 16 keys in the enum, there are only 11 adapters supporting 7 different cloud storage providers. The providers Minio and Backblaze B2 have both a native API and support for the S3 API.

### Configuration object

To enforce that the configuration object contains a `provider` key, it expects the configuration object to be of type `StorageAdapterConfig`

```typescript
interface AdapterConfig {
  bucketName?: string;
  checkIfBucketExists?: boolean; // see below, default true
  [id: string]: any; // any service specific mandatory or optional key
}

interface StorageAdapterConfig extends AdapterConfig {
  provider: Provider;
}
```

Besides the mandatory key `provider` one or more keys may be mandatory or optional dependent on the provider; for instance keys for passing credentials such as `keyFilename` for Google Storage or `accessKeyId` and `secretAccessKey` for Amazon S3, and keys for further configuring the storage service such as `StoragePipelineOptions` for Azure Blob.

#### Checking if the bucket exists

Before it works with a file or lists the files, the adapter checks if the bucket exists, so that a missing bucket gives the same error with every provider: `No bucket '<name>' found.`. That costs a request per call. If you know that your bucket exists, you can skip the check:

- for all calls, with `checkIfBucketExists: false` in the config (or `?checkIfBucketExists=false` in a config url)
- for a single call, with `checkIfBucketExists: false` in its options; `checkIfBucketExists: true` turns the check on again for that call

Without the check, a missing bucket results in the error of the service itself, and some methods can't tell a missing bucket from a missing file: `fileExists` returns `false` and `removeFile` returns the message that the file doesn't exist. The methods that work on buckets, like `createBucket`, `clearBucket` and `deleteBucket`, always check.

### Configuration URL

The general format of configuration urls is:

```typescript
const u = "protocol://username:password@host:port/path/to/object?region=auto&option2=value2...";
```

For most storage services `username` and `password` are the credentials, such as key id and secret but this is not mandatory; you may use these values for other purposes.

The protocol part of the url defines the storage provider and must match the value of one of the keys in the `Provider` type:

- `local://` &rarr; local storage
- `aws://` &rarr; Amazon S3 (and fully S3 compatible providers)
- `gs://` &rarr; Google Cloud
- `gcs://` &rarr; Google Cloud (alias of `gs://`)
- `azure://` &rarr; Azure Blob Storage
- `s3://` &rarr; Amazon S3 (and partly S3 compatibles: Backblaze, Cloudflare, Cubbit and MinIO)
- `minio://` &rarr; MinIO
- `minio-s3://` &rarr; MinIO S3 API
- `b2://` &rarr; Backblaze B2
- `backblaze://` &rarr; Backblaze B2
- `b2-s3://` &rarr; Backblaze B2 S3 API
- `backblaze-s3://` &rarr; Backblaze B2 S3 API
- `r2://` &rarr; Cloudflare R2 Storage
- `cloudflare://` &rarr; Cloudflare R2 Storage
- `cubbit://` &rarr; Cubbit Storage

Note that some providers can be addressed by multiple protocols, e.g. for Google Cloud Storage you can use both `gcs` and `gs`.

Also note that `s3` and `aws` are different packages with the same implementation: `aws` is meant for Amazon S3, `s3` for other services with an S3 compatible API, with the `endpoint` of the service in the config. Cloudflare R2, Cubbit and the S3 APIs of Backblaze B2 and MinIO have their own adapter: `r2`, `cubbit`, `b2-s3` and `minio-s3`.

<!--
```typescript
// example with extra Azure option "maxTries"
const c = "azure://account_name:account_key@bucket_name?maxTries=10";

// internally the config url is converted to a config object:
const c1 = {
  provider: Provider.AZURE,
  accountName: "account_name",
  accountKey: "account_key",
  bucketName: "bucket_name",
  maxTries: 10,
};
```
// -->

The url parser generates a generic object with generic keys that resembles the standard javascript [URL object](https://developer.mozilla.org/en-US/docs/Web/API/URL). This object will be converted to the adapter specific AdapterConfig format in the constructor of the adapter. When converted the `searchParams` object will be flattened into the config object, for example:

```typescript
// port and bucket
const u = "aws://key:secret@the-buck/path/to/object?region=auto&option2=value2";

// output parser
const p = {
  protocol: "aws",
  username: "key",
  password: "secret",
  host: "the-buck",
  port: null,
  path: "path/to/object",
  searchParams: { region: "auto", option2: "value2" },
};

// AdapterConfigAmazonS3
const c = {
  provider: "aws",
  accessKeyId: "key",
  secretAccessKey: "secret",
  bucketName: "the-buck",
  region: "auto",
  option2: "value2",
};
```

The components of the url represent config parameters and because not all adapters require the same and/or the same number of parameters, not all components of the url are mandatory. When you leave certain components out, it may result in an invalid url according to the [official specification](https://en.wikipedia.org/wiki/Uniform_Resource_Identifier) but the parser will parse them anyway.

```typescript
// port and bucket
const u = "aws://part1:part2@bucket:9000/path/to/object?region=auto&option2=value2";
const p = {
  protocol: "aws",
  username: "part1",
  part2: "part2",
  host: "bucket",
  port: "9000",
  path: "path/to/object",
  searchParams: { region: "auto", option2: "value2" },
};

// no bucket but with @
const u = "aws://part1:part2@:9000/path/to/object?region=auto&option2=value2";
const p = {
  protocol: "aws",
  username: "part1",
  password: "part2",
  host: null,
  port: "9000",
  path: "path/to/object",
  searchParams: { region: "auto", option2: "value2" },
};

// no bucket
const u = "aws://part1:part2:9000/path/to/object?region=auto&option2=value2";
const p = {
  protocol: "aws",
  username: "part1",
  password: "part2",
  host: null,
  port: "9000",
  path: "path/to/object",
  searchParams: { region: "auto", option2: "value2" },
};

// no credentials, note: @ is mandatory in order to be able to parse the bucket name
const u = "aws://@bucket/path/to/object?region=auto&option2=value2";
const p = {
  protocol: "aws",
  username: null,
  password: null,
  host: "bucket",
  port: null,
  path: "path/to/object",
  searchParams: { region: "auto", option2: "value2" },
};

// no credentials, no bucket
const u = "aws:///path/to/object?region=auto&option2=value2";
const p = {
  protocol: "aws",
  username: "/path/to/object",
  password: null,
  host: null,
  port: null,
  path: null,
  searchParams: { region: "auto", option2: "value2" },
};

// no credentials, no bucket, no extra options (query string)
const u = "aws:///path/to/object";
const p = {
  protocol: "aws",
  username: "/path/to/object",
  password: null,
  host: null,
  port: null,
  path: null,
  searchParams: null,
};

// only protocol
const u = "aws://";
const p = { protocol: "aws", username: null, password: null, host: null, port: null, path: null, searchParams: null };

// absolutely bare
const u = "aws";
const p = { protocol: "aws", username: null, password: null, host: null, port: null, path: null, searchParams: null };
```

### How bucketName is used

If you provide a bucket name it will be stored in the state of the Storage instance. This makes it for instance possible to add a file to a bucket without specifying the name of bucket:

```typescript
storage.addFile("path/to/your/file"); // the file was automatically added to the selected bucket
```

Note that if the bucket does not exist it will not be created automatically for you when you create a Storage instance! This was the case in earlier versions but as of version 2.0.0 you have to create the bucket yourself using `createBucket`.

## Adapters

The adapters are the key part of this library; where the `Storage` is merely a thin wrapper, adapters perform the actual actions on the cloud storage by translating generic API methods calls to storage provider specific calls. The adapters are not part of the Storage Abstraction package; you need to install the separately. See [How it works](#how-it-works).

A description of the available adapters; what the configuration objects and URLs look like and what the default values are can be found in the README of the adapter packages:

| provider        | npm command                           | readme                                                                                             |
| --------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Local storage   | `npm i @sab-js/adapter-local`         | [**npm.com&#8599;**](https://www.npmjs.com/package/@sab-js/adapter-local?activeTab=readme)         |
| Amazon S3       | `npm i @sab-js/adapter-amazon-s3`     | [**npm.com&#8599;**](https://www.npmjs.com/package/@sab-js/adapter-amazon-s3?activeTab=readme)     |
| Azure Blob      | `npm i @sab-js/adapter-azure-blob`    | [**npm.com&#8599;**](https://www.npmjs.com/package/@sab-js/adapter-azure-blob?activeTab=readme)    |
| Backblaze B2    | `npm i @sab-js/adapter-backblaze-b2`  | [**npm.com&#8599;**](https://www.npmjs.com/package/@sab-js/adapter-backblaze-b2?activeTab=readme)  |
| Google Cloud    | `npm i @sab-js/adapter-google-cloud`  | [**npm.com&#8599;**](https://www.npmjs.com/package/@sab-js/adapter-google-cloud?activeTab=readme)  |
| MinIO           | `npm i @sab-js/adapter-minio`         | [**npm.com&#8599;**](https://www.npmjs.com/package/@sab-js/adapter-minio?activeTab=readme)         |
| S3              | `npm i @sab-js/adapter-s3`            | [**npm.com&#8599;**](https://www.npmjs.com/package/@sab-js/adapter-s3?activeTab=readme)            |
| Backblaze B2 S3 | `npm i @sab-js/adapter-backblaze-s3`  | [**npm.com&#8599;**](https://www.npmjs.com/package/@sab-js/adapter-backblaze-s3?activeTab=readme)  |
| Cubbit          | `npm i @sab-js/adapter-cubbit-s3`     | [**npm.com&#8599;**](https://www.npmjs.com/package/@sab-js/adapter-cubbit-s3?activeTab=readme)     |
| Cloudflare R2   | `npm i @sab-js/adapter-cloudflare-s3` | [**npm.com&#8599;**](https://www.npmjs.com/package/@sab-js/adapter-cloudflare-s3?activeTab=readme) |
| MinIO S3        | `npm i @sab-js/adapter-minio-s3`      | [**npm.com&#8599;**](https://www.npmjs.com/package/@sab-js/adapter-minio-s3?activeTab=readme)      |

You can also add more adapters yourself very easily, see [below](#adding-more-adapters).

> [!NOTE]
> Note that the S3 adapter supports Amazon, Cubbit, Cloudflare R2 and the S3 API of Backblaze B2 and Minio.
> The Amazon S3 adapter only supports Amazon and fully compatible S3 providers
> It is recommended to use the provider specific S3 adapter (e.g. MinIO S3 `sab-adapter-minio-s3`) instead of the generic S3 adapter.

## Adapter Introspect API

These methods can be used to introspect the adapter. Unlike all other methods, these methods do not return a promise but return a value immediately.

### getProvider

```typescript
getProvider(): Provider;
```

Returns the cloud storage provider, value is a member of the enum `Provider`.

Also implemented as getter:

```typescript
const storage = new Storage(config);
console.log(storage.provider);
```

<hr>

### getSelectedBucket

```typescript
getSelectedBucket(): null | string
```

Returns the name of the bucket that you've provided with the config upon instantiation or that you've set afterwards using `setSelectedBucket`

Also implemented as getter:

```typescript
const storage = new Storage(config);
console.log(storage.bucketName);
```

<hr>

### setSelectedBucket

```typescript
setSelectedBucket(null | string): void
```

Sets the name of the bucket that will be stored in the local state of the Adapter instance. This overrides the value that you may have provided with the config upon instantiation. You can also clear this value by passing `null` as argument.

If you use this method to select a bucket you don't have to provide a bucket name when you call any of these methods:

- `createBucket`
- `clearBucket`
- `deleteBucket`
- `bucketExists`
- `bucketIsPublic`
- `addFile`, `addFileFromStream`, `addFileFromBuffer`, `addFileFromPath`
- `getFileAsStream`
- `getPublicURL`, `getSignedURL`
- `fileExists`
- `removeFile`
- `listFiles`
- `sizeof`

Also implemented as setter:

```typescript
const storage = new Storage(config);
storage.bucketName = "the-buck-2";
```

<hr>

### getConfiguration

```typescript
getConfiguration(): AdapterConfig
```

Returns the typed configuration object as provided when the storage was instantiated. If you have provided the configuration in url form, the function will return it as an configuration object.

Also implemented as getter:

```typescript
const storage = new Storage(config);
console.log(storage.config);
```

<hr>

### getConfigurationError

```typescript
getConfigurationError(): string | null
```

Returns an error message if something has gone wrong with initialization or authorization. Returns `null` otherwise.

Also implemented as getter:

```typescript
const storage = new Storage(config);
console.log(storage.configError);
```

<hr>

### getServiceClient

```typescript
getServiceClient(): any
```

Under the hood some adapters create an instance of a service client that actually makes connection with the cloud storage. If that is the case, this method returns the instance of that service client.

For instance in the adapter for Amazon S3 an instance of the S3Client of the aws sdk v3 is instantiated; this instance will be returned if you call `getServiceClient` on a storage instance with an S3 adapter.

```typescript
// inside the Amazon S3 adapter an instance of the S3Client is created. S3Client is part of the aws-sdk
this._client = new S3Client();
```

This method is particularly handy if you need to make API calls that are not implemented in this library. The example below shows how the `CopyObjectCommand` is used directly on the service client of the Amazon S3 adapter. The API of the Storage Abstraction does not (yet) offer a method to copy an object that is already stored in the cloud so this can be a way to circumvent that.

```typescript
const storage = new Storage(config);
const client = storage.getServiceClient(); // returns an instance of AWS S3Client

const input = { Bucket: "destinationbucket", CopySource: "/sourcebucket/HappyFace.jpg", Key: "HappyFaceCopy.jpg" };
const command = new CopyObjectCommand(input);
const response = await client.send(command);
```

Also implemented as getter:

```typescript
const storage = new Storage(config);
console.log(storage.serviceClient);
```

> [!NOTE]
> You can also access the service client by instantiating an adapter directly.

```typescript
const clientAzure = new AdapterAzureBlob(config).serviceClient;
const clientAmazon = new AdapterAmazonS3(config).serviceClient;
// and so on
```

You can use this direct instantiation if you have added functionality to one specific adapter that hasn't been implemented in the other adapters. Note however that this also defeats the purpose of this library: to abstract away differences in cloud storage APIs by providing a limited but generic set of API calls.

## Adapter API

These methods are actually accessing the underlying cloud storage service. All these methods are async and return a promise that always resolves in a `ResponseObject` type or a variant thereof:

```typescript
export interface ResultObject {
  value: string | null;
  error: string | null;
}
```

If the call succeeds the `error` key will be `null` and the `value` key will hold the returned value. This can be a simple string `"ok"`, a status message, a warning or for instance an array of bucket names.

In case the call yields an error, the `value` key will be `null` and the `error` key will hold the error message. Usually this is the error message as sent by the cloud storage service so if necessary you can lookup the error message in the documentation of that service to learn more about the error.

### listBuckets

```typescript
listBuckets(): Promise<ResultObjectBuckets>
```

return type:

```typescript
export type ResultObjectBuckets = { value: Array<string> | null; error: string | null };
```

Returns an array with the names of all buckets in the storage.

> [!NOTE]
> dependent on the type of storage and the credentials used, you may need extra access rights for this action. E.g.: sometimes a user may only access the contents of one single bucket.

<hr>

### listFiles

```typescript
listFiles(...args:
  [bucketName?: string, numFiles?: number] |
  [numFiles?: number] |
  [bucketName?: string]
)): Promise<ResultObjectFiles>;
```

return type:

```typescript
export type ResultObjectFiles = { error: string | null; value: Array<[string, number]> | null };
```

Returns a list of all files in the bucket; for each file a tuple is returned: the first value is the path and the second value is the size of the file. If the call succeeds the `value` key will hold an array of tuples.

The `bucketName` arg is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will set to `"no bucket selected"`.

<hr>

### bucketIsPublic

```typescript
bucketIsPublic(bucketName?: string): Promise<ResultObjectBoolean>;
```

return type:

```typescript
export type ResultObjectBoolean = { error: string | null; value: boolean | null };
```

Check if the bucket is publicly accessible.

The `bucketName` arg is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will set to `"no bucket selected"`.

> [!NOTE]
> Both Cloudflare R2 and Cubbit do not provide a way to check if a bucket is public. You have to check this in the respective web consoles. Using this method returns an error `{Cubbit | Cloudflare} does not support checking if a bucket is public, please use the {Cubbit | Cloudflare} web console";`

> [!NOTE]
> If you are connected to Azure using a SAS token this method will return an error: "This request is not authorized to perform this operation using this permission."
> Please use any of the other ways to login to Azure if you want to use this method.

<hr>

### bucketExists

```typescript
bucketExists(bucketName?: string): Promise<ResultObjectBoolean>;
```

return type:

```typescript
export type ResultObjectBoolean = { error: string | null; value: boolean | null };
```

Check whether a bucket exists or not. If the call succeeds the `value` key will hold a boolean value.

The `bucketName` arg is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will set to `"no bucket selected"`.

<hr>

### fileExists

```typescript
fileExists(...args:
  [bucketName: string, fileName: string, options?: Options] |
  [fileName: string, options?: Options]
): Promise<ResultObjectBoolean>;
```

return type:

```typescript
export type ResultObjectBoolean = { error: string | null; value: boolean | null };
```

Check whether a file exists or not. If the call succeeds the `value` key will hold a boolean value. A directory isn't a file: for the name of a directory the value is `false`.

By setting `checkIfBucketExists` to `false` in the options you can skip the check if the bucket exists; that saves a request if you know that the bucket exists. To skip it for all calls, set `checkIfBucketExists: false` in the config, see [Checking if the bucket exists](#checking-if-the-bucket-exists).

The `bucketName` arg is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will set to `"no bucket selected"`.

<hr>

### createBucket

```typescript
createBucket(...args:
  [bucketName?: string, options?: Options] |
  [options?: Options]
): Promise<ResultObject>;
```

```typescript
type Options {
  public: boolean,
  [anykey]: any
};
```

return type:

```typescript
export interface ResultObject {
  value: string | null;
  error: string | null;
}
```

Creates a new bucket. If successful, value will hold a string "ok". You can provide extra storage-specific settings such as access rights using the `options` object.

If you want to create a public bucket add a key `public` to the options object and set its value to `true`.

By default a bucket is private and has no versioning.

Fails if the bucket already exists. This is done because bucket names must be globally unique so if the bucket already exists it might have been created by someone else and may therefor not be accessible for you.

> [!NOTE]
> Setting `public` to true equals `access='blob'` in Azure Blob Storage; if you want to set your bucket to another access level you add it to the options object:
>
> ```typescript
> // set custom access level
> createBucket("test", { access: "container" });
> ```

> [!NOTE]
> Cloudflare R2 and the S3 API of Backblaze don't support creating a public bucket; please use the web console of these services to make your bucket public.

> [!NOTE]
> Cloudflare R2 only supports public buckets if you add a custom domain to your bucket, see [the documentation](https://developers.cloudflare.com/r2/buckets/public-buckets/#managed-public-buckets-through-r2dev) on the Cloudflare site. You can add a custom domain to your bucket in the Cloudflare Console.

> [!NOTE]
> Cubbit allows you to create a public bucket but if you want the files stored in the bucket to be public as well you need to add `{ACL: "public-read"}` or `{ACL: "public-read-write"}` to the options object of `addFileFromPath`, `addFileFromBuffer` and `addFileFromStream` as well:
>
> ```typescript
> addFileFromPath({
>   bucketName: "test",
>   origPath: "path/to/your/file.ext",
>   targetPath: "new-name.ext",
>   options: { ACL: "public-read" },
> });
> ```
>
> Note that adding `{ACL: "public-read"}` or `{ACL: "public-read-write"}` also makes files in a private bucket publicly accessible!

If the bucket was created successfully the `value` key will hold the string "ok".

If you wanted to create a public bucket and the bucket couldn't be made public because Backblaze with S3 API and Cloudflare R2 don't support it, `value` will hold `Bucket ${bucketName} created successfully but you can only make this bucket public using the ${provider} web console`.

If the bucket exists or if creating the bucket fails for another reason the `error` key will hold the error message.

The `bucketName` arg is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will set to `"no bucket selected"`.

> [!NOTE]
> dependent on the type of storage and the credentials used, you may need extra access rights for this action. E.g.: sometimes a user may only access the contents of one single bucket and has no rights to create a new bucket. Additionally you may not have the rights to create a public bucket.

<hr>

### clearBucket

```typescript
clearBucket(bucketName?: string): Promise<ResultObject>;
```

return type:

```typescript
export interface ResultObject {
  value: string | null;
  error: string | null;
}
```

Removes all files in the bucket. If the call succeeds the `value` key will hold the string "ok". Backblaze B2 uses by default a form of versioning which can't be turned off, `clearBucket` automatically removes all existing versions of the file.

On a bucket where you've turned on versioning yourself (for instance on Amazon S3, MinIO, Cubbit or Google Cloud), `clearBucket` removes the current files and keeps their older versions, so you keep the history that you turned versioning on for. `deleteBucket` removes the older versions too.

The `bucketName` arg is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will set to `"no bucket selected"`.

> Note: dependent on the type of storage and the credentials used, you may need extra access rights for this action.

<hr>

### deleteBucket

```typescript
deleteBucket(bucketName?: string): Promise<ResultObject>;
```

return type:

```typescript
export interface ResultObject {
  value: string | null;
  error: string | null;
}
```

Deletes the bucket and all files in it. If the call succeeds the `value` key will hold the string "ok". If the deleted bucket was the selected bucket, selected bucket will be set to `null`.

On a bucket with versioning, `deleteBucket` also removes all older versions of the files and the delete markers that removing a file leaves behind; the services only delete an empty bucket.

Does not fail if the bucket doesn't exist.

The `bucketName` arg is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will set to `"no bucket selected"`.

> Note: dependent on the type of storage and the credentials used, you may need extra access rights for this action.

<hr>

### addFile

```typescript
addFile(params: FilePathParams | FileStreamParams | FileBufferParams): Promise<ResultObject>;
```

A generic method that is called under the hood when you call `addFileFromPath`, `addFileFromStream` or `addFileFromBuffer`. It adds a file to a bucket and accepts the file in 3 different ways; as a path, a stream or a buffer, dependent on the type of `params`.

There is no difference between using this method or one of the 3 specific methods. For details about the `params` object and the return value see the documentation below.

<hr>

### addFileFromPath

```typescript
addFileFromPath(params: FilePathParams): Promise<ResultObject>;
```

param type:

```typescript
export type FilePathParams = {
  bucketName?: string;
  origPath: string;
  targetPath: string;
  options?: {
    [id: string]: any;
    checkIfBucketExists: boolean;
    ACL?: string; // for Cubbit S3
  };
};
```

return type:

```typescript
export interface ResultObject {
  value: string | null;
  error: string | null;
}
```

Copies a file from a local path `origPath` to the provided path `targetPath` in the storage. The value for `targetPath` needs to include at least a file name. You can provide extra storage-specific settings such as access rights using the `options` object.

By setting `checkIfBucketExists` to `false` you can skip the bucket check. This is useful when you have limited the access rights to the bucket. To skip it for all calls, set `checkIfBucketExists: false` in the config, see [Checking if the bucket exists](#checking-if-the-bucket-exists).

The key `bucketName` is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will hold `"no bucket selected"`.

If the call is successful `value` will hold the string "ok".

> [!NOTE]
> For Cubbit: if you want the files stored in a public bucket to be public as well you need to add `{ACL: "public-read"}` or `{ACL: "public-read-write"}` to the options object.

<hr>

### addFileFromBuffer

```typescript
addFileFromBuffer(params: FileBufferParams): Promise<ResultObject>;
```

param type:

```typescript
export type FileBufferParams = {
  bucketName?: string;
  buffer: Buffer;
  targetPath: string;
  options?: {
    [id: string]: any;
    checkIfBucketExists: boolean;
    ACL?: string; // for Cubbit S3
  };
};
```

return type:

```typescript
export interface ResultObject {
  value: string | null;
  error: string | null;
}
```

Copies a buffer to a file in the storage. The value for `targetPath` needs to include at least a file name. You can provide extra storage-specific settings such as access rights using the `options` object.

By setting `checkIfBucketExists` to `false` you can skip the bucket check. This is useful when you have limited the access rights to the bucket. To skip it for all calls, set `checkIfBucketExists: false` in the config, see [Checking if the bucket exists](#checking-if-the-bucket-exists).

The key `bucketName` is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will hold `"no bucket selected"`.

If the call is successful `value` will hold the string "ok".

This method is particularly handy when you want to move uploaded files directly to the storage, for instance when you use Express.Multer with [MemoryStorage](https://github.com/expressjs/multer#memorystorage).

> [!NOTE]
> For Cubbit: if you want the files stored in a public bucket to be public as well you need to add `{ACL: "public-read"}` or `{ACL: "public-read-write"}` to the options object.

<hr>

### addFileFromStream

```typescript
addFileFromStream(params: FileStreamParams): Promise<ResultObject>;
```

param type:

```typescript
export type FileStreamParams = {
  bucketName?: string;
  stream: Readable;
  targetPath: string;
  options?: {
    [id: string]: any;
    checkIfBucketExists: boolean;
    ACL?: string; // for Cubbit S3
  };
};
```

return type:

```typescript
export interface ResultObject {
  value: string | null;
  error: string | null;
}
```

Allows you to stream a file directly to the storage. The value for `targetPath` needs to include at least a file name. You can provide extra storage-specific settings such as access rights using the `options` object.

By setting `checkIfBucketExists` to `false` you can skip the bucket check. This is useful when you have limited the access rights to the bucket. To skip it for all calls, set `checkIfBucketExists: false` in the config, see [Checking if the bucket exists](#checking-if-the-bucket-exists).

The key `bucketName` is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will set to `"no bucket selected"`.

If the call is successful `value` will hold the string "ok".

This method is particularly handy when you want to store files while they are being processed; for instance if a user has uploaded a full-size image and you want to store resized versions of this image in the storage; you can pipe the output stream of the resizing process directly to the storage.

> [!NOTE]
> For Cubbit: if you want the files stored in a public bucket to be public as well you need to add `{ACL: "public-read"}` or `{ACL: "public-read-write"}` to the options object.

<hr>

### getPresignedUploadURL

```typescript
getPresignedUploadURL(
  [bucketName: string, fileName: string, options?: Options] |
  [fileName: string, options?: Options]
): Promise<ResultObjectObject>;
```

Options:

```typescript
type Options = { expiresIn?: number; [id: string]: any };
```

return type:

```typescript
export interface ResultObject {
  value: { url: string; [id: string]: any } | null;
  error: string | null;
}
```

Returns a presigned upload URL that you can use to upload a file without having to log in to the cloud storage service.

By setting `checkIfBucketExists` to `false` in the options you can skip the check if the bucket exists; that saves a request if you know that the bucket exists. To skip it for all calls, set `checkIfBucketExists: false` in the config, see [Checking if the bucket exists](#checking-if-the-bucket-exists).

The key `bucketName` is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will set to `"no bucket selected"`.

The way presigned upload URLs are implemented in the various cloud storage services differs a lot. Below code examples for the supported services:

#### Amazon S3, Backblaze S3, Cloudflare R2, Cubbit and MinIO S3

```typescript
const r = await storage.getPresignedUploadURL("the-bucket", "test.jpg", {
  expiresIn: 3600, // seconds, default 300
  conditions: [
    ["starts-with", "$key", fileName], // only upload if the name of the uploaded file matches
    ["content-length-range", 1, 25 * 1024 * 1024], // limit upload to 25MB
    ["starts-with", "$Content-Type", "image/"], // only allow images
    { "x-amz-server-side-encryption": "AES256" },
    { acl: "private" }, // if using ACLs
    ["starts-with", "$x-amz-meta-user", ""], // force certain metadata fields
  ],
  fields: { "x-amz-server-side-encryption": "AES256", acl: "bucket-owner-full-control" },
});

// Process the result in Node 18+ using Node native fetch and FormData:

const {
  value: { url, fields },
} = r;
const form = new FormData();
const fileBuffer = fs.readFileSync("./tests/data/image1.jpg");

Object.entries((r.value as any).fields).forEach(([field, value]) => {
  form.append(field, value as string);
});
form.append("file", new Blob([fileBuffer]), fileName);

response = await fetch(url, { method: "POST", body: form });
```

#### Azure Blob

```typescript
const r = await storage.getPresignedUploadURL("the-bucket", "test.jpg", {
  expiresIn: 3600, // seconds, default 300
  startsAt: -60, // seconds, default -60
  permissions: { add: true, create: true, write: true },
});

// Process the result in Node 18+ using Node native fetch PUT:

const {
  value: { url },
} = r;
const fileBuffer = fs.readFileSync("./tests/data/image1.jpg");

response = await fetch(url, { method: "PUT", body: fileBuffer, headers: { "x-ms-blob-type": "BlockBlob" } });
```

#### Backblaze B2 (native API)

```typescript
const r = await storage.getPresignedUploadURL("the-bucket");

// Process the result in Node 18+ using Node native fetch POST:

const {
  value: { url, authToken },
} = r;
const fileBuffer = fs.readFileSync("./tests/data/image1.jpg");

response = await fetch(url, {
  method: "POST",
  body: fileBuffer,
  headers: {
    Authorization: authToken,
    "X-Bz-File-Name": "test.jpg",
    "Content-Type": "image/jpeg",
    "X-Bz-Content-Sha1": crypto.createHash("sha1").update(fileBuffer).digest("hex"),
    "X-Bz-Info-Author": "sab-test", // anything goes
  },
});
```

> [!NOTE]
> You don't have to specify a filename and there are no options such as `expiresIn` available. The Backblaze B2 upload url is standard valid for 24 hours and this isn't customizable

#### Google Cloud Storage

```typescript
const r = await storage.getPresignedUploadURL("the-bucket", "test.jpg", {
  expiresIn: 3600, // seconds, default 300
  version: "v4", // either "v2" or "v4", defaults to "v4"
  action: "write", // either "write", "read", "delete" or "resumable", defaults to "write"
  contentType: "application/octet-stream", // set content type to match your file type or use the default "application/octet-stream" that works in any case
});

// Process the result in Node 18+ using Node native fetch PUT:

const {
  value: { url },
} = r;
const fileBuffer = fs.readFileSync("./tests/data/image1.jpg");

response = await fetch(url, {
  method: "PUT",
  body: fileBuffer,
  headers: {
    "Content-Type": "application/octet-stream", // content type must match with the value specified above!
  },
});
```

#### Minio

```typescript
const r = await storage.getPresignedUploadURL("the-bucket", "test.jpg", {
  expiresIn: 3600, // seconds, default 300
});

// Process the result in Node 18+ using Node native fetch PUT:

const {
  value: { url },
} = r;
const fileBuffer = fs.readFileSync("./tests/data/image1.jpg");

response = await fetch(url, {
  method: "PUT",
  body: fileBuffer,
  headers: { "Content-Type": "application/octet-stream" },
});
```

<hr>

### getPublicURL

````typescript
getPublicURL(...args:
  [bucketName: string, fileName: string, options?: Options] |
  [fileName: string, options?: Options]
): Promise<ResultObject>;

param type:

```typescript
type Options {
  [id: string]: any;
  noCheck?: boolean;
  withoutDirectory?: boolean; // only for the local adapter
}
````

return type:

```typescript
export type ResultObject = { value: string | null; error: string | null };
```

Returns the public url of the file. Returns an error if the bucket is not public.

The `bucketName` arg is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will set to `"no bucket selected"`.

With the `noCheck` key in the options object set to `true` you can bypass the check if the bucket is actually public. Using this the method will always return a url. The bypass was put in place because Cubbit and Backblaze S3 don't support checking if a bucket is public using their API; you can only check this using the web console of Cubbit and Backblaze respectively. You should only use this bypass if you are sure the bucket is public otherwise the url returned will be unreachable.

The Amazon S3 SDK doesn't have a method to retrieve a public url, instead the url is composed of known data using a cloud service specific template:

- Amazon: `https://${bucket_name}.s3.${region}.amazon.com/${file_name}`
- Backblaze S3: `https://${bucket_name}.s3.${region}.backblazeb2.com/${file_name}`
- Cloudflare: N/A, see below
- Cubbit: `https://${bucket_name}.s3.cubbit.eu/${file_name}`
- Minio S3: `https://${endpoint}/${bucketName}/${fileName}`

Although Cloudflare R2 is a S3 compatible storage, this method cannot return a public url because Cloudflare R2 only supports public buckets if you add a custom domain to your bucket, see [the documentation](https://developers.cloudflare.com/r2/buckets/public-buckets/#managed-public-buckets-through-r2dev) on the Cloudflare site. You can add a custom domain to your bucket in the Cloudflare Console and after that you can simply construct the url of the bucket in your own code. You could enable and use the Public Development URL but that is not meant to be used for production. Alternately, you could use a pre-signed url instead of a public url.

For the local adapter you can use the key `withoutDirectory` in the options object:

```typescript
const s = new Storage({ provider: Provider.LOCAL, directory: "./your_working_dir/sub_dir", bucketName: "bucketName" });

const url1 = getPublicURL("bucketName", "fileName.jpg");
// your_working_dir/sub_dir/bucketName/fileName.jpg

const url2 = getPublicURL("bucketName", "fileName.jpg", { withoutDirectory: true });
// bucketName/fileName.jpg
```

<hr>

### getSignedURL

```typescript
getSignedURL(...args:
  [bucketName: string, fileName: string, options?: Options] |
  [fileName: string, options?: Options]
): Promise<ResultObject>;
```

param type:

```typescript
export Options {
  expiresIn: number // number of seconds the url is valid, defaults to a week (604800)
  [id: string]: any;
}
```

return type:

```typescript
export type ResultObject = { value: string | null; error: string | null };
```

Returns a signed url of the file.

The `bucketName` arg is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will set to `"no bucket selected"`.

Because the local adapter does not support signed urls, this method behaves exactly the same as `getPublicURL` when using the local adapter, see previous section.

> [!NOTE]
> If you are connected to Azure using the password less option or with a SAS token you get an error: "Can only generate the SAS when the client is initialized with a shared key credential"
> Please use any of the other ways to login to Azure if you want to use this method.

<hr>

### getFileAsStream

```typescript
getFileAsStream(...args:
  [bucketName: string, fileName: string, options?: StreamOptions] |
  [fileName: string, options?: StreamOptions]
): Promise<ResultObjectStream>;
```

param type:

```typescript
export interface StreamOptions extends Options {
  start?: number;
  end?: number;
}
```

return type:

```typescript
export type ResultObjectStream = { value: Readable | null; error: string | null };
```

Returns a file in the storage as a readable stream. You can pass in extra options. If you use the keys `start` and/or `end` only the bytes between `start` and `end` of the file will be returned.

The `bucketName` arg is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will set to `"no bucket selected"`.

Some examples:

```typescript
getFileAsReadable("bucket-name", "image.png"); // &rarr; reads whole file

getFileAsReadable("bucket-name", "image.png", {}); // &rarr; reads whole file

getFileAsReadable("bucket-name", "image.png", { start: 0 }); // &rarr; reads whole file

getFileAsReadable("bucket-name", "image.png", { start: 0, end: 1999 }); // &rarr; reads first 2000 bytes

getFileAsReadable("bucket-name", "image.png", { end: 1999 }); // &rarr; reads first 2000 bytes

getFileAsReadable("bucket-name", "image.png", { start: 2000 }); // &rarr; reads file from byte 2000
```

<hr>

### removeFile

```typescript
removeFile(...args:
  [bucketName: string, fileName: string, options?: Options] |
  [fileName: string, options?: Options]
): Promise<ResultObject>;
```

return type:

```typescript
export interface ResultObject {
  error: string | null;
  value: string | null;
}
```

Removes a file from the bucket. Does not fail if the file doesn't exist.

The `bucketName` arg is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will set to `"no bucket selected"`.

If the bucket can not be found an error will be returned: `No bucket ${bucketname} found`.

By setting `checkIfBucketExists` to `false` in the options you can skip the check if the bucket exists; that saves a request if you know that the bucket exists. To skip it for all calls, set `checkIfBucketExists: false` in the config, see [Checking if the bucket exists](#checking-if-the-bucket-exists).

If the call succeeds the `value` key will hold the string "ok".

If the file can not be found `value` will be: `No file '${filename}' found in bucket '${bucketname}'`.

<hr>

### sizeOf

```typescript
sizeOf(...args:
  [bucketName: string, fileName: string, options?: Options] |
  [fileName: string, options?: Options]
): Promise<ResultObjectNumber>;
```

return type:

```typescript
export type ResultObjectNumber = { error: string | null; value: number | null };
```

Returns the size of a file.

The `bucketName` arg is optional; if you don't pass a value the selected bucket will be used. The selected bucket is the bucket that you've passed with the config upon instantiation or that you've set afterwards using `setSelectedBucket`. If no bucket is selected the value of the `error` key in the result object will set to `"no bucket selected"`.

If the call succeeds the `value` key will hold the size of the file.

By setting `checkIfBucketExists` to `false` in the options you can skip the check if the bucket exists; that saves a request if you know that the bucket exists. To skip it for all calls, set `checkIfBucketExists: false` in the config, see [Checking if the bucket exists](#checking-if-the-bucket-exists).

## Storage API

The Storage class has two extra method besides all methods of the `IAdapter` interface.

### <a name='getadapter'></a>getAdapter

```typescript
getAdapter(): IAdapter;

// also implemented as getter
const s = new Storage({provider: Provider.S3})
const a = s.adapter;
```

Returns the instance of the Adapter class that this Storage instance is currently using to access a storage service.

<hr>

### <a name='switchadapter'></a>switchAdapter

```typescript
switchAdapter(config: string | AdapterConfig): void;
```

This method is used to instantiate the right adapter when you create a Storage instance. The method can also be used to switch to another adapter in an existing Storage instance at runtime.

The config parameter is the same type of object or URL that you use to instantiate a Storage. This method can be handy if your application needs a view on multiple storages.

If your application needs to copy over files from one storage service to another, say for instance from Google Cloud to Amazon S3, then it is more convenient to create 2 separate Storage instances:

```typescript
import { Storage } from "@sab-js/storage-abstraction"

const s1 = new Storage({provider: "s3"});
const s2 = new Storage({provider: "gs"});

s2.addFile({
  bucketName: "bucketOnGoogleCloud"
  stream: s1.getFileAsStream("bucketOnAmazon", "some-image.png"),
  targetPath: "copy-of-some-image.png",
})

```

## Comparison with other libraries

Two other well known JavaScript libraries offer a storage abstraction: [Flydrive](https://flydrive.dev) and [unstorage](https://unstorage.unjs.io). Flydrive is, like this library, built for files in buckets; unstorage is a key-value store that can also keep its data in a bucket. In short:

- choose **this library** if you want to manage buckets from your code, need Azure Blob, Backblaze B2 (native API) or MinIO (native API), or prefer errors as values over exceptions
- choose **Flydrive** if you need per-file visibility, more file metadata (content type, last modified), pagination, or copying and moving files
- choose **unstorage** if you want to store key-value data, such as a cache or app data, that runs in the browser, on Node.js and on edge workers alike

|                                            | This library                                        | Flydrive                                              | unstorage                                                              |
| :----------------------------------------- | :-------------------------------------------------- | :---------------------------------------------------- | :--------------------------------------------------------------------- |
| Model                                      | files in buckets                                    | files on "disks"                                      | key-value                                                              |
| Local file system                          | yes                                                 | yes                                                   | yes                                                                    |
| Amazon S3 and S3-compatible                | yes: S3, Backblaze B2, Cloudflare R2, Cubbit, MinIO | yes: S3, Cloudflare R2, DigitalOcean Spaces, Supabase | yes, tested with Amazon S3 and Cloudflare R2                           |
| Google Cloud Storage                       | yes                                                 | yes                                                   | no                                                                     |
| Azure Blob Storage                         | yes                                                 | no                                                    | yes                                                                    |
| Backblaze B2 native API, MinIO native API  | yes                                                 | no                                                    | no                                                                     |
| Other backends                             |                                                     |                                                       | dozens of key-value drivers, and an experimental Cloudflare R2 binding |
| Create, clear, delete and list buckets     | yes                                                 | no, the bucket is set in the config                   | no, the bucket is set in the config                                    |
| Public URLs                                | yes, except Cloudflare R2                           | yes                                                   | not documented                                                         |
| Signed download URLs                       | yes; the local adapter returns a public URL         | yes                                                   | not documented                                                         |
| Presigned upload URLs                      | yes, except the local adapter                       | yes                                                   | not documented                                                         |
| Read a file as a stream                    | yes, also a byte range                              | yes, also a byte range                                | yes, a web `ReadableStream`                                            |
| Upload from a stream, buffer or local file | all three                                           | all three                                             | not documented for streams and files                                   |
| File metadata                              | size, exists                                        | size, content type, ETag, last modified, exists       | depends on the driver                                                  |
| List files                                 | name and size, with a maximum number                | with a pagination token                               | keys                                                                   |
| Copy and move files                        | no                                                  | yes                                                   | no                                                                     |
| Public or private                          | per bucket                                          | per file                                              | not documented                                                         |
| Errors                                     | returned as `{ value, error }`                      | thrown, typed errors                                  | thrown                                                                 |
| Runtimes                                   | Node.js 22 and up                                   | Node.js 24 and up                                     | browser, Node.js and edge workers                                      |
| Licence                                    | MIT                                                 | MIT                                                   | MIT                                                                    |

Checked in December 2026 against Flydrive 2.2.0 and unstorage 1.17.6 and 2.0.0-beta.0, using their documentation and source code; "not documented" means we could not find it in their documentation. These libraries change, so please check their documentation, and let us know by creating an [issue](https://github.com/sab-js/storage-abstraction/issues) if something is out of date.

## Contributing

How to add an adapter and how to run the tests is explained in [CONTRIBUTING.md](https://github.com/sab-js/storage-abstraction/blob/main/CONTRIBUTING.md).

### Register your adapter

This section has moved to [CONTRIBUTING.md](https://github.com/sab-js/storage-abstraction/blob/main/CONTRIBUTING.md#register-your-adapter).

## Example application

> [!NOTE]
> not yet updated to API 2.0!

A simple application that shows how you can use the storage abstraction package can be found in [this repository](https://github.com/sab-js/storage-abstraction-example). It uses and Ts.ED and TypeORM and it consists of both a backend and a frontend.

## Questions and requests

Please let us know if you have any questions and/or request by creating an [issue](https://github.com/sab-js/storage-abstraction/issues).
