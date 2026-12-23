# Google Cloud Storage Adapter

> [!NOTE]
> This package used to be published as `@tweedegolf/sab-adapter-google-cloud`, which is deprecated. If you are upgrading, replace `@tweedegolf/sab-adapter-google-cloud` with `@sab-js/adapter-google-cloud` and use `@sab-js/storage-abstraction` instead of `@tweedegolf/storage-abstraction`.

An adapter that provides an abstraction layer over the API of the Google cloud storage service.

This adapter is one of the adapters that is meant to be used as a plugin of the [Storage Abstraction package](https://www.npmjs.com/package/@sab-js/storage-abstraction). However it can be used standalone as well, see [below](#standalone).

The [API](https://github.com/sab-js/storage-abstraction/tree/main?tab=readme-ov-file#adapter-api) of the adapter abstracts away the differences between the API's of cloud storage services. The API only supports the basic, most commonly used cloud service operations such as creating a bucket, storing files and so on.

It is also possible to access all the specific functionality of the cloud service API through the service client of the adapter, see [here](https://github.com/sab-js/storage-abstraction/tree/main?tab=readme-ov-file#getserviceclient).

If you are new to the Storage Abstraction library you may want to read [this](https://github.com/sab-js/storage-abstraction/blob/main/README.md#how-it-works) first.

```typescript
import { Storage, Provider } from "@sab-js/storage-abstraction";

// the credentials are read from the key file that the environment variable
// GOOGLE_APPLICATION_CREDENTIALS points to, see Application Default Credentials below
const configuration = {
  provider: Provider.GCS,
};

const storage = new Storage(configuration);

const result = await storage.listBuckets();

console.log(result);
```

The Storage class is cloud service agnostic and doesn't know anything about the adapter it uses and adapters are completely interchangeable. It only expects the adapter to have implemented all methods of the `IAdapter` interface, see the [API](https://github.com/sab-js/storage-abstraction/blob/main/README.md#adapter-api).

When you create a Storage instance it checks the mandatory `provider` key in the configuration object and then loads the appropriate adapter module automatically from your node_modules folder using `require()`. For more information please read [this](https://github.com/sab-js/storage-abstraction/blob/main/CONTRIBUTING.md#register-your-adapter).

## Configuration

The configuration object that you pass to the Storage constructor is forwarded to the constructor of the adapter.

The Storage constructor is only interested in the `provider` key of the configuration object, all other keys are necessary for configuring the adapter.

The Storage constructor expects the configuration to be of type `StorageAdapterConfig`.

The adapter expects the configuration to be of type `AdapterConfig` or a type that extends this type.

```typescript
export interface AdapterConfig {
  bucketName?: string;
  [id: string]: any; // any mandatory or optional key
}

export interface StorageAdapterConfig extends AdapterConfig {
  provider: string;
}
```

The type of the configuration object for this adapter:

```typescript
export interface AdapterConfigGoogleCloud extends AdapterConfig {
  // path to a service account key file; keyFile is an alias
  keyFilename?: string;
  keyFile?: string;
  // the content of a service account key file
  credentials?: { [id: string]: any };
  // your own auth client, e.g. a JWT or an ExternalAccountClient from google-auth-library
  authClient?: AuthClient;
  projectId?: string;
  scopes?: string | Array<string>;
}
```

## Examples

Examples with configuration object, using [Application Default Credentials](#application-default-credentials):

```typescript
const s = new Storage({
  provider: Provider.GCS,
});

const s = new Storage({
  provider: Provider.GCS,
  bucketName: "the-buck",
});
```

Same examples with configuration url:

```typescript
const s = new Storage("gcs://");

const s = new Storage("gcs://@the-buck");
```

For more information about configuration urls please read [this](https://github.com/sab-js/storage-abstraction/blob/main/README.md#configuration-url).

## Authentication

There are three ways to log in:

1. [Application Default Credentials](#application-default-credentials): no credentials in the config, the Google Cloud libraries find them by themselves. This works with a key file, with `gcloud auth application-default login`, and on Google Cloud with the service account of the machine.
2. A service account key, as a path with `keyFilename` (or its alias `keyFile`), or as an object with `credentials`.
3. Your own auth client from `google-auth-library`, with `authClient`.

Use only one of `keyFilename`, `keyFile`, `credentials` and `authClient`.

### Service account key

```typescript
const s = new Storage({
  provider: Provider.GCS,
  keyFilename: "path/to/keyFile.json",
});

// or with the content of the key file:
const s = new Storage({
  provider: Provider.GCS,
  credentials: JSON.parse(fs.readFileSync("path/to/keyFile.json", "utf-8")),
});

// or with an object, e.g. with values from environment variables
const s = new Storage({
  provider: Provider.GCS,
  projectId: "your-project-id",
  // `type: "service_account"` is optional
  credentials: {
    client_email: process.env.GOOGLE_CLIENT_EMAIL, // your-service-account@your-project-id.iam.gserviceaccount.com
    // line breaks in env vars are often stored as "\n"
    private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n"),
  },
});
```

The project id is read from the key, unless you set `projectId` in the config.

> [!NOTE]
> Since version 11, `google-auth-library` has deprecated the options `keyFilename`, `keyFile` and `credentials`. These options accept any type of credential configuration, and some types make the library fetch URLs, read files or run programs; a security risk if the configuration comes from a source you don't control. That's why the adapter doesn't pass these options on to `@google-cloud/storage`. It creates the auth client itself, as Google recommends: it only accepts a service account key (`"type": "service_account"`) and creates a `JWT` client for it. A key without `type` also counts as a service account key, so `{ client_email, private_key }` works too. Any other type of credential configuration results in a config error.

### Your own auth client

For other types of credentials, for instance workload identity federation, create the auth client yourself and pass it in as `authClient`. The adapter passes it on as is.

Also set `projectId`: `@google-cloud/storage` doesn't get the project id from the auth client. Without it, the calls that need a project id, like `listBuckets` and `createBucket`, have to find it elsewhere, for instance in the environment variable `GOOGLE_CLOUD_PROJECT`, and fail or wait a long time if they can't.

```typescript
import { ExternalAccountClient } from "google-auth-library";

const s = new Storage({
  provider: Provider.GCS,
  projectId: "your-project-id",
  authClient: ExternalAccountClient.fromJSON(yourValidatedConfig),
});
```

Use the same major version of `google-auth-library` as the adapter does (version 11).

## Application Default Credentials

The Google Cloud libraries can find the credentials by themselves; these are the Application Default Credentials (ADC). The deprecation of `keyFilename` and `credentials` doesn't apply to them.

```typescript
const s = new Storage({ provider: Provider.GCS });
// using a config url:
const s = new Storage("gcs://");
// and even:
const s = new Storage("gcs");
```

Set this environment variable to the path of your service account key file:

```shell
GOOGLE_APPLICATION_CREDENTIALS="path/to/keyFile.json"
```

Without it, the libraries look for the credentials that `gcloud auth application-default login` creates, or, when running on Google Cloud, use the service account of the machine. See [How Application Default Credentials works](https://cloud.google.com/docs/authentication/application-default-credentials).

## Standalone

You can also use the adapter standalone, without the need to create a Storage instance:

```typescript
import { AdapterGoogleCloud } from "@sab-js/adapter-google-cloud";

const a = new AdapterGoogleCloud();
const r = await a.listBuckets();
console.log(r);
```

## API

For a complete description of the Adapter API see [this part](https://github.com/sab-js/storage-abstraction/blob/main/README.md#adapter-api) documentation of the Storage Abstraction package readme.
