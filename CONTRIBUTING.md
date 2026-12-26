# Contributing

Questions, bug reports and requests are welcome as an [issue](https://github.com/sab-js/storage-abstraction/issues). This file is about adding an adapter, running the tests and the code style; how to use the library is explained in the [README](README.md).

## Adding an adapter

It is relatively easy to add an adapter for an unsupported cloud service. Note however that many cloud storage services are compatible with Amazon S3 so if that is the case, please check first if the Amazon S3 adapter does the job; it might work right away. However, sometimes even if a storage service is S3 compatible you have to write a separate adapter. For instance: although MinIO is S3 compliant it was necessary to write a separate adapter for MinIO.

If you want to add an adapter you can choose to make your adapter a class or a function; so if you don't like OOP you can implement your adapter using FP or any other coding style or programming paradigm you like.

Your adapter might have additional dependencies such as a service client library, like for instance the aws-sdk as is used in the Amazon S3 adapter. Add these dependencies to the package.json file in the `./publish/YourAdapter` folder.

You may want to add your Adapter code to this package, in that case please add your dependencies to the package.json file in the root folder of the Storage Abstraction package as well. Your dependencies will not be added to the Storage Abstraction package when published to npm because only the files in the publish folder are published and there is a stripped version of the package.json file in the `./publish/Storage` folder.

You may also want to add some tests for your adapter and it would be very much appreciated if you could publish your adapter to npm and add your adapter to this README, see [this table](README.md#adapters).

Follow these steps:

1. Add a new type to the `Provider` enum in `./src/types/general.ts`
2. Define a configuration object (and a configuration url if you like)
3. Write your adapter, make sure it implements all API methods
4. Register your adapter in `./src/adapters.ts`
5. Publish your adapter on npm.
6. You may also want to add the newly supported cloud storage provider to the keywords array in the package.json file of the Storage Abstraction storage (note: there 2 package.json file for this package, one in the root folder and another in the publish folder)

### Add your storage type

You should add the name of the your type to the enum `Provider` in `./src/types/general.ts`. It is not mandatory but may be very handy.

```typescript
// add your type to the enum
export enum Provider {
  LOCAL = "local",
  GS = "gs",        // Google Cloud Storage
  S3 = "s3",        // Amazon S3
  B2 = "b2",        // BackBlaze B2
  AZURE = "azure",  // Microsoft Azure Blob
  MINIO = "minio",
  ...
  YOUR_PROVIDER = "your-provider",
}
```

### Define your configuration

A configuration object type should at least contain a key `provider`. To enforce this the Storage class expects the config object to be of type `StorageAdapterConfig`:

```typescript
export interface AdapterConfig {
  bucketName?: string;
  [id: string]: any; // eslint-disable-line
}

export interface StorageAdapterConfig extends AdapterConfig {
  provider: Provider;
}
```

For your custom configuration object you can either choose to extend `StorageAdapterConfig` or `AdapterConfig`. If you choose the latter you can use your adapter standalone without having to specify a redundant key `provider`, which is why the configuration object of all existing adapters extend `AdapterConfig`.

```typescript
export interface YourAdapterConfig extends AdapterConfig {
  additionalKey: string,
  ...
}

const s = new Storage({
  provider: Provider.YOUR_PROVIDER, // mandatory for Storage
  key1: string, // other mandatory or optional key that your adapter need for instantiation
  key2: string,
}) // works!

const a = new YourAdapter({
  key1: string,
  key2: string,

}) // works because provider is not mandatory
```

Also your configuration URL should at least contain the provider. The name of the provider is used for the protocol part of the URL. Upon instantiation the Storage class checks if a protocol is present on the provided URL.

example:

```typescript
// your configuration URL
const u = "your-provider://user:pass@bucket_name?option1=value1&...";
```

You can format the configuration URL completely as you like as long as your adapter has an appropriate function to parse it into the configuration object that your adapter expects. If your url follows the standard URL format you don't need to write a parse function, you can import the `parseUrl` function from `./src/util.ts`.

For more information about configuration URLs please read [this section](README.md#configuration-url)

### Adapter class

It is recommended that your adapter class extends `AbstractStorage`. If you look at the [code](src/AbstractAdapter.ts) you can see that it implements the complete introspective API. `getServiceClient` returns an `any` value and `getConfig` returns a generic `AdapterConfig` object; you may want to override these methods to make them return your adapter specific types.

Note that all API methods that have and optional `bucketName` arg are implemented as overloaded methods:

- `clearBucket`
- `deleteBucket`
- `bucketExists`
- `bucketIsPublic`
- `getPublicURL`
- `getSignedURL`
- `getFileAsStream`
- `fileExists`
- `removeFile`
- `listFiles`
- `sizeof`

The implementation of these methods in the AbstractAdapter handles the overloading part and performs some general checks that apply to all adapters. Then they call the cloud specific protected 'tandem' function that handles the adapter specific logic. The tandem function has the same name with an underscore prefix.

For instance: the implementation of `clearBucket` in AbstractAdapter checks for a `bucketName` arg and if it is not provided it looks if there is a selected bucket set. It also checks for configuration errors. Then it calls `_clearBucket` which should be implemented in your adapter code to handle your cloud storage specific logic. This saves you a lot of hassle and code in your adapter module.

One other thing to note is the way `addFileFromPath`, `addFileFromBuffer` and `addFileFromReadable` are implemented; these are all forwarded to the API function `addFile`. This function stores files in the storage using 3 different types of origin; a path, a buffer and a stream. Because these ways of storing have a lot in common they are grouped together in a single method.

If you look at `addFile` you see that just like the overloaded methods mentioned above, the implementation handles some generic logic and then calls `_addFile` in your adapter code.

The abstract stub methods need to be implemented and the other `IAdapter` methods can be overridden in the your adapter class if necessary. Note that your adapter should not implement the methods `getAdapter` and `switchAdapter`; these are part of the Storage API.

You don't necessarily have to extend `AbstractAdapter` but if you choose not to your class should implement the `IAdapter` interface. You'll find some configuration parse functions in the separate file `./src/util.ts` so you can easily import these in your own class if these are useful for you.

You can use this [template](src/template_class.ts) as a starting point for your adapter. The template contains a lot of additional documentation per method.

### Adapter function

The only requirement for this type of adapter is that your module exports a function `createAdapter` that takes a configuration object or URL as parameter and returns an object that has the shape or type of the interface `IAdapter`.

You may want to check if you can use some of the utility functions defined in `./src/util.js`. Also there is a [template](src/template_functional.ts) file that you can use as a starting point for your module.

### Register your adapter

The `switchAdapter` method of Storage parses the type from the configuration and then creates the appropriate adapter instance. This is done by a lookup table that maps a storage type to a tuple that contains the name of the adapter and the path to the adapter module:

```typescript
export const adapterClasses = {
  s3: ["AdapterAmazonS3", "@sab-js/adapter-amazon-s3"],
  your_type: ["AdapterYourService", "@you/sab-adapter-your-service"],
  ...
};
```

If `switchAdapter` fails to find the module at the specified path it tries to find it in the source folder by looking for a file that has the same name as your adapter, so in the example above it looks for `./src/AdapterYourService.ts`.

Once the module is found it will be loaded at runtime using `require()`. An error will be thrown the type is not declared or if the module can not be found.

The lookup table is defined in `./src/adapters.ts`.

### Adding your adapter code to this package

You can create your own adapter in a separate repository and publish it from there to npm. You may also want to add your adapter code to this package, to do this follow these steps:

1. Place the adapter in the `./src` folder
2. Create a file that contains all your types in the `./src/types` folder
3. Create an index file in the `./src/indexes` folder
4. Create a folder with the same name as your adapter in the `./publish` folder
5. Add a package.json and a README.md file to this folder
6. Add your adapter to the file `scripts/copy.ts`

## Tests

The tests use the Node.js test runner. To run them, clone the repository and install the dependencies with `npm install`.

You can run the tests against local emulators, which needs Docker but no accounts, or against the real cloud services, which needs credentials. For an overview of which emulator and which service every adapter is tested against, see [docs/test-matrix.md](docs/test-matrix.md).

### Emulators

The emulators run in Docker containers, see [docker-compose.yml](tests/emulators/docker-compose.yml): S3Mock for the S3 adapters, Silo (a fork of MinIO) for the MinIO adapters, Azurite for Azure and fake-gcs-server for Google Cloud. There is no emulator for the native Backblaze B2 API, so the `b2` adapter is only tested against the real service.

```bash
npm run emulators-up
npm run test-emulators
npm run emulators-down
```

These tests run in GitHub Actions on every pull request and on every push to `main`.

### Real services

Copy `.env.default` to `.env` and fill in the credentials of the services you want to test. The credentials must allow creating, listing and deleting buckets.

```bash
# all providers
npm test

# one or more providers
TEST_PROVIDERS=s3 npm test
TEST_PROVIDERS=aws,r2 npm test
```

Use the values of the `Provider` enum, see [here](README.md#instantiate-a-storage); aliases like `gcs` and `cloudflare` work as well.

The test files run one at a time (`--test-concurrency=1`). In parallel they send so many requests at once that some services start refusing them; Backblaze B2, for instance, answers with "503 Service Unavailable".

The tests create buckets whose names start with `sab-test-<provider>-` and delete them afterwards. A test that fails halfway may leave buckets behind; you can delete them with:

```bash
TEST_PROVIDERS=r2 npm run test-cleanup
```

This deletes every bucket whose name starts with `sab-test-r2-`, so don't run it while tests are running against the same account.

In GitHub Actions these tests run every week, and you can start them manually from the Actions tab, for all providers or for a selection.

### Config scenarios

Some services offer more than one way to log in: Azure with an account key, a SAS token, a connection string or Microsoft Entra ID, and Google Cloud with Application Default Credentials, a key file, a credentials object or your own auth client. Each of these is a config scenario in [scenarios.ts](tests/helpers/scenarios.ts), with an id like `azure:sas-token`.

The functional tests run the default scenario of every provider, and [configScenarios.test.ts](tests/api/configScenarios.test.ts) runs a short test for the other scenarios. The tests only run the scenarios for the credentials you have: a scenario whose environment variables are missing is skipped, and the skip message lists the missing variables. In CI the tests run in strict mode instead, with `TEST_STRICT=true`: a scenario whose environment variables are missing fails, so a missing or misspelled secret doesn't go unnoticed.

The scenario `azure:entra-id` logs in with Microsoft Entra ID: the config only has the account name, and the adapter logs in with `DefaultAzureCredential` from `@azure/identity`. The adapter code is the same for every way to log in, so the scenario accepts any of these, set in `.env` or your shell (see [.env.default](.env.default)):

1. a client secret: `AZURE_TENANT_ID`, `AZURE_CLIENT_ID` and `AZURE_CLIENT_SECRET`;
2. a federated token: `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, and `AZURE_FEDERATED_TOKEN_FILE` with the path to a file that contains the token;
3. the account you're logged in with through `az login`. Whether you are logged in can't be checked with environment variables, so set `AZURE_CLI_LOGGED_IN` to `true` after logging in.

If you set up more than one, `DefaultAzureCredential` uses the first one in this order. If that one fails, for instance because the client secret is wrong, the scenario fails; it doesn't fall back to the next one. The identity needs a data role on the storage account, like Storage Blob Data Contributor. In CI the scenario logs in with a client secret, from the secrets `AZURE_TENANT_ID`, `AZURE_CLIENT_ID` and `AZURE_CLIENT_SECRET` of the `real-services` environment.

`TEST_PROVIDERS` also accepts scenario ids. This runs all tests with the SAS token scenario:

```bash
TEST_PROVIDERS=azure:sas-token npm test
```

The SAS token scenario reads the token from `AZURE_STORAGE_SAS_TOKEN`. To create a token that is valid for one hour from your account name and key, run:

```sh
export AZURE_STORAGE_SAS_TOKEN=$(npm run -s set-azure-sas-token)
```

Pass a number of days to create a token that lasts longer. The real-services workflow reads the token from the secret `AZURE_STORAGE_SAS_TOKEN` of the `real-services` environment, so it needs a token that is valid until the next time you renew it, for example 90 days:

```sh
npm run -s set-azure-sas-token -- 90 | gh secret set AZURE_STORAGE_SAS_TOKEN --env real-services
```

A token signed with the account key can only be revoked by rotating the account key, so use a storage account that is only used for testing.

### Unit tests

The parsing of config URLs and the handling of Google Cloud credentials are tested without network, see the folder [tests/unit](tests/unit). These tests run together with the other tests, but you can also run them on their own:

```bash
node --import tsx --test "tests/unit/*.test.ts"
```

## Code style

The code is formatted with [Prettier](https://prettier.io); its settings are in `package.json`. Format your changes before you commit them, with format on save in your editor or with:

```bash
npx prettier --write .
```

Commits that only change formatting, like reformatting the whole repository, are listed in [.git-blame-ignore-revs](.git-blame-ignore-revs), so that `git blame` shows who last changed the code itself. GitHub uses this file automatically; to use it locally, run this once in your clone:

```bash
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

If you make such a commit yourself, add its full hash to the file in a separate commit.
