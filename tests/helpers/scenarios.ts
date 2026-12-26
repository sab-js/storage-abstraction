// The configurations the tests run with, grouped per provider. Every provider has a default
// scenario; Azure and Google Cloud have extra scenarios for their other ways to log in.
// Config strings aren't tested here: tests/unit/configString.test.ts checks that they are
// parsed into the same config objects that are used here.
//
// Which scenarios run is decided in getScenarios.ts; see there for TEST_PROVIDERS.

import fs from "fs";
import dotenv from "dotenv";
import { JWT, OAuth2Client } from "google-auth-library";
import { StorageAdapterConfig, Provider } from "../../src/types/general";
import { createAzureSasToken } from "./azure_utils";

export type ConfigScenario = {
  // "<provider>" if a provider has one scenario, otherwise "<provider>:<method>", e.g.
  // "azure:sas-token"; the same id can exist for both targets
  id: string;
  provider: Provider;
  // "real": the real service, "emulator": a container in tests/emulators, "any": both
  target: "real" | "emulator" | "any";
  // the scenario that runs the full test suite for its provider; at most one per provider and
  // target. A provider without a default scenario (b2f) only runs in the smoke test, unless it is
  // selected with TEST_PROVIDERS, see getSuiteScenarios() in getScenarios.ts
  default?: boolean;
  // env vars the scenario needs; if one is missing the scenario is skipped, or fails in strict
  // mode (see getScenarios.ts)
  requires?: Array<string>;
  // for requirements that `requires` can't express, like "one of these sets of env vars":
  // returns null if they are met, otherwise a description of what is missing
  checkEnv?: () => string | null;
  // credential env vars that the service SDKs read by themselves; these are removed from
  // process.env (see AMBIENT_ENV) and only set while this scenario runs
  ambientEnv?: Array<string>;
  // known problem: the tests of this scenario run as "todo", so they don't fail the run
  todo?: string;
  // features the service (usually an emulator) doesn't support; the tests of a feature are
  // skipped with the reason given here
  // (publicBuckets: creating a public bucket, bucketIsPublic: checking if a bucket is public,
  // expiredUrls: rejecting a signed or presigned upload url after it has expired)
  limitations?: { signedUrls?: string; publicBuckets?: string; bucketIsPublic?: string; expiredUrls?: string };
  // lazy, so that env vars are read when the scenario runs
  config: () => StorageAdapterConfig | string;
};

dotenv.config({ quiet: true });

// Snapshot of the environment, read by the scenarios below. The SDKs read credentials from
// process.env by themselves (AWS_ACCESS_KEY_ID, GOOGLE_APPLICATION_CREDENTIALS, ...); if a
// config value gets lost in an adapter, the SDK would silently fall back to these and the test
// would pass anyway. That's why they are removed from process.env;
// a scenario that wants an SDK to use them lists them in `ambientEnv`.
export const env: NodeJS.ProcessEnv = { ...process.env };

export const AMBIENT_ENV = [
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "AWS_SESSION_TOKEN",
  "AWS_REGION",
  "AWS_DEFAULT_REGION",
  "AWS_PROFILE",
  "GOOGLE_APPLICATION_CREDENTIALS",
  "GOOGLE_CLOUD_PROJECT",
  "GCLOUD_PROJECT",
  // google-auth-library also reads these lowercase variants
  "google_application_credentials",
  "google_cloud_project",
  "gcloud_project",
  // @google-cloud/storage sends every request to this emulator if it's set; the gs emulator
  // scenario uses apiEndpoint instead
  "STORAGE_EMULATOR_HOST",
  "AZURE_CLIENT_ID",
  "AZURE_TENANT_ID",
  "AZURE_CLIENT_SECRET",
  "AZURE_CLIENT_CERTIFICATE_PATH",
  "AZURE_FEDERATED_TOKEN_FILE",
  "AZURE_USERNAME",
  "AZURE_PASSWORD",
];

const localDirectory = env.LOCAL_DIRECTORY || "tests/test_directory";

/**
 * Local
 */
const local: Array<ConfigScenario> = [
  {
    id: "local",
    provider: Provider.LOCAL,
    target: "any",
    default: true,
    config: () => ({ provider: Provider.LOCAL, directory: localDirectory }),
  },
];

/**
 * Emulators, see tests/emulators/docker-compose.yml; hosts and ports can be overridden with env vars
 */
const s3Endpoint = `http://${env.EMULATOR_S3_HOST || "127.0.0.1"}:${env.EMULATOR_S3_PORT || "9090"}`;
const siloHost = env.EMULATOR_SILO_HOST || "127.0.0.1";
const siloPort = env.EMULATOR_SILO_PORT || "9000";
const azuriteEndpoint = env.EMULATOR_AZURITE_ENDPOINT || "http://127.0.0.1:10000";
const gcsEndpoint = env.EMULATOR_GCS_ENDPOINT || "http://127.0.0.1:4443";
const emulatorRegion = "us-east-1";
// root credentials of the Silo container, see MINIO_ROOT_USER/MINIO_ROOT_PASSWORD in docker-compose.yml
const siloUser = "minioadmin";
const siloPassword = "minioadmin";
// well-known Azurite development account, see https://github.com/Azure/Azurite#default-storage-account
const azuriteAccountName = "devstoreaccount1";
const azuriteAccountKey = "Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==";
const azuriteConnectionString = `DefaultEndpointsProtocol=http;AccountName=${azuriteAccountName};AccountKey=${azuriteAccountKey};BlobEndpoint=${azuriteEndpoint}/${azuriteAccountName};`;

// The S3 adapters use virtual-hosted style urls (bucket.host) by default, which S3Mock doesn't
// handle (createBucket fails with "already exists"); the config is passed on to the S3Client so
// we can force path style urls (host/bucket). S3Mock accepts any credentials.
function s3Emulator(provider: Provider): Array<ConfigScenario> {
  return [
    {
      id: provider,
      provider,
      target: "emulator",
      default: true,
      limitations: {
        publicBuckets: "S3Mock doesn't support public access blocks and bucket policies",
        expiredUrls: "S3Mock doesn't check signatures, so it accepts expired urls",
      },
      config: () => ({
        provider,
        endpoint: s3Endpoint,
        region: emulatorRegion,
        accessKeyId: "test",
        secretAccessKey: "test",
        forcePathStyle: true,
        // S3Mock returns the checksum of the whole file with a range request, which makes the
        // S3 client refuse the response; only check checksums if the operation requires it
        responseChecksumValidation: "WHEN_REQUIRED",
      }),
    },
  ];
}

const emulators: Array<ConfigScenario> = [
  ...s3Emulator(Provider.S3),
  ...s3Emulator(Provider.AWS),
  ...s3Emulator(Provider.B2_S3),
  ...s3Emulator(Provider.R2),
  ...s3Emulator(Provider.CUBBIT),
  // MinIO S3
  {
    id: "minio-s3",
    provider: Provider.MINIO_S3,
    target: "emulator",
    default: true,
    config: () => ({
      provider: Provider.MINIO_S3,
      endpoint: `http://${siloHost}:${siloPort}`,
      region: emulatorRegion,
      accessKeyId: siloUser,
      secretAccessKey: siloPassword,
    }),
  },
  // MinIO
  {
    id: "minio",
    provider: Provider.MINIO,
    target: "emulator",
    default: true,
    config: () => ({
      provider: Provider.MINIO,
      endPoint: siloHost,
      port: parseInt(siloPort, 10),
      useSSL: false,
      region: emulatorRegion,
      accessKey: siloUser,
      secretKey: siloPassword,
    }),
  },
  // Azure, Azurite
  {
    id: "azure:connection-string",
    provider: Provider.AZURE,
    target: "emulator",
    default: true,
    config: () => ({ provider: Provider.AZURE, connectionString: azuriteConnectionString }),
  },
  {
    id: "azure:account-key",
    provider: Provider.AZURE,
    target: "emulator",
    config: () => ({
      provider: Provider.AZURE,
      accountName: azuriteAccountName,
      accountKey: azuriteAccountKey,
      blobDomain: azuriteEndpoint,
    }),
  },
  {
    id: "azure:sas-token",
    provider: Provider.AZURE,
    target: "emulator",
    config: () => ({
      provider: Provider.AZURE,
      accountName: azuriteAccountName,
      sasToken: createAzureSasToken(azuriteAccountName, azuriteAccountKey),
      blobDomain: azuriteEndpoint,
    }),
  },
  // Google Cloud, fake-gcs-server
  {
    id: "gs",
    provider: Provider.GS,
    target: "emulator",
    default: true,
    limitations: {
      signedUrls: "the emulator runs without credentials, so urls can't be signed",
      publicBuckets: "fake-gcs-server doesn't support IAM policies",
      bucketIsPublic: "fake-gcs-server doesn't support IAM policies",
    },
    // Since version 9, @google-cloud/storage also authenticates the requests to a custom endpoint;
    // fake-gcs-server doesn't check the token, so a client with a dummy token is enough
    config: () => ({
      provider: Provider.GS,
      apiEndpoint: gcsEndpoint,
      projectId: "test-project",
      authClient: emulatorAuthClient(),
    }),
  },
];

// an auth client with an access token that doesn't expire, for the Google Cloud emulator
function emulatorAuthClient(): OAuth2Client {
  const client = new OAuth2Client();
  client.setCredentials({ access_token: "emulator", expiry_date: Date.now() + 365 * 24 * 60 * 60 * 1000 });
  return client;
}

/**
 * Real services, credentials come from .env (locally) or from the GitHub environment
 * "real-services" (CI), see .env.default
 */

// S3 compatible services that are configured with an endpoint, a key pair and optionally a region
function s3Service(provider: Provider, prefix: string): Array<ConfigScenario> {
  const region = `${prefix}_REGION`;
  const endpoint = `${prefix}_ENDPOINT`;
  const accessKeyId = `${prefix}_ACCESS_KEY_ID`;
  const secretAccessKey = `${prefix}_SECRET_ACCESS_KEY`;
  const requires = [endpoint, accessKeyId, secretAccessKey];
  return [
    {
      id: provider,
      provider,
      target: "real",
      default: true,
      requires,
      config: () => ({
        provider,
        region: env[region],
        endpoint: env[endpoint],
        accessKeyId: env[accessKeyId],
        secretAccessKey: env[secretAccessKey],
      }),
    },
  ];
}

// Amazon S3, with the AWS adapter and with the generic S3 adapter
function aws(provider: Provider.AWS | Provider.S3): Array<ConfigScenario> {
  const requires = ["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_REGION"];
  return [
    {
      id: provider,
      provider,
      target: "real",
      default: true,
      requires,
      config: () => ({
        provider,
        accessKeyId: env.AWS_ACCESS_KEY_ID,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
        region: env.AWS_REGION,
      }),
    },
  ];
}

const azureAccount = ["AZURE_STORAGE_ACCOUNT_NAME", "AZURE_STORAGE_ACCOUNT_KEY"];

// The ways azure:entra-id can log in with DefaultAzureCredential; the env vars of the first two
// are read by the Azure SDK itself, see AMBIENT_ENV.
const azureEntraIdEnv = ["AZURE_TENANT_ID", "AZURE_CLIENT_ID", "AZURE_CLIENT_SECRET", "AZURE_FEDERATED_TOKEN_FILE"];
function azureEntraIdLogin(): string | null {
  const clientSecret = ["AZURE_TENANT_ID", "AZURE_CLIENT_ID", "AZURE_CLIENT_SECRET"];
  const federatedToken = ["AZURE_TENANT_ID", "AZURE_CLIENT_ID", "AZURE_FEDERATED_TOKEN_FILE"];
  if (clientSecret.every((key) => env[key]) || federatedToken.every((key) => env[key])) {
    return null;
  }
  // whether you are logged in with `az login` can't be checked with env vars
  if (env.AZURE_CLI_LOGGED_IN === "true") {
    return null;
  }
  return `a way to log in with Microsoft Entra ID: ${clientSecret.join(" + ")}, or ${federatedToken.join(" + ")}, or AZURE_CLI_LOGGED_IN=true after \`az login\``;
}

const services: Array<ConfigScenario> = [
  ...aws(Provider.AWS),
  ...aws(Provider.S3),
  ...s3Service(Provider.B2_S3, "B2_S3"),
  ...s3Service(Provider.R2, "R2"),
  ...s3Service(Provider.CUBBIT, "CUBBIT"),
  // MinIO S3
  {
    id: "minio-s3",
    provider: Provider.MINIO_S3,
    target: "real",
    default: true,
    requires: ["MINIO_ENDPOINT_S3", "MINIO_REGION", "MINIO_ACCESS_KEY", "MINIO_SECRET_KEY"],
    config: () => ({
      provider: Provider.MINIO_S3,
      endpoint: env.MINIO_ENDPOINT_S3,
      region: env.MINIO_REGION,
      accessKeyId: env.MINIO_ACCESS_KEY,
      secretAccessKey: env.MINIO_SECRET_KEY,
    }),
  },
  // MinIO
  {
    id: "minio",
    provider: Provider.MINIO,
    target: "real",
    default: true,
    requires: ["MINIO_ENDPOINT", "MINIO_ACCESS_KEY", "MINIO_SECRET_KEY"],
    config: () => ({
      provider: Provider.MINIO,
      endPoint: env.MINIO_ENDPOINT,
      port: env.MINIO_PORT,
      useSSL: env.MINIO_USE_SSL,
      region: env.MINIO_REGION,
      accessKey: env.MINIO_ACCESS_KEY,
      secretKey: env.MINIO_SECRET_KEY,
    }),
  },
  // Backblaze B2, native API
  {
    id: "b2",
    provider: Provider.B2,
    target: "real",
    default: true,
    requires: ["B2_APPLICATION_KEY_ID", "B2_APPLICATION_KEY"],
    config: () => ({
      provider: Provider.B2,
      applicationKeyId: env.B2_APPLICATION_KEY_ID,
      applicationKey: env.B2_APPLICATION_KEY,
    }),
  },
  // Backblaze B2 with the functional example adapter (src/AdapterBackblazeB2F.ts). It isn't
  // published as a package, so it has no default scenario: it only runs in the smoke test, and
  // runs the full suite with TEST_PROVIDERS=b2f
  {
    id: "b2f",
    provider: Provider.B2F,
    target: "real",
    requires: ["B2_APPLICATION_KEY_ID", "B2_APPLICATION_KEY"],
    config: () => ({
      provider: Provider.B2F,
      applicationKeyId: env.B2_APPLICATION_KEY_ID,
      applicationKey: env.B2_APPLICATION_KEY,
    }),
  },
  // Azure Blob Storage
  {
    id: "azure:account-key",
    provider: Provider.AZURE,
    target: "real",
    default: true,
    requires: azureAccount,
    config: () => ({
      provider: Provider.AZURE,
      accountName: env.AZURE_STORAGE_ACCOUNT_NAME,
      accountKey: env.AZURE_STORAGE_ACCOUNT_KEY,
    }),
  },
  {
    id: "azure:connection-string",
    provider: Provider.AZURE,
    target: "real",
    requires: ["AZURE_STORAGE_CONNECTION_STRING"],
    config: () => ({ provider: Provider.AZURE, connectionString: env.AZURE_STORAGE_CONNECTION_STRING }),
  },
  {
    // an account SAS token for the blob service; the tests create and delete containers, so it
    // needs the resource types service, container and object, and all permissions
    id: "azure:sas-token",
    provider: Provider.AZURE,
    target: "real",
    requires: ["AZURE_STORAGE_ACCOUNT_NAME", "AZURE_STORAGE_SAS_TOKEN"],
    config: () => ({
      provider: Provider.AZURE,
      accountName: env.AZURE_STORAGE_ACCOUNT_NAME,
      sasToken: env.AZURE_STORAGE_SAS_TOKEN,
    }),
  },
  {
    // Microsoft Entra ID: the config only has the account name and the adapter logs in with
    // DefaultAzureCredential. Which way to log in it uses doesn't matter for the adapter, so
    // this scenario accepts all three that DefaultAzureCredential tries, in this order:
    // a client secret, a federated token file, the account of `az login` (see azureEntraIdLogin).
    // The identity needs a data role on the storage account, like Storage Blob Data Contributor.
    id: "azure:entra-id",
    provider: Provider.AZURE,
    target: "real",
    requires: ["AZURE_STORAGE_ACCOUNT_NAME"],
    checkEnv: azureEntraIdLogin,
    ambientEnv: azureEntraIdEnv,
    config: () => ({ provider: Provider.AZURE, accountName: env.AZURE_STORAGE_ACCOUNT_NAME }),
  },
  // Google Cloud Storage
  {
    // the adapter creates a JWT client from the key file, see getStorageOptions() in
    // src/AdapterGoogleCloud.ts
    id: "gs:key-file",
    provider: Provider.GS,
    target: "real",
    requires: ["GOOGLE_APPLICATION_CREDENTIALS"],
    config: () => ({ provider: Provider.GS, keyFilename: env.GOOGLE_APPLICATION_CREDENTIALS }),
  },
  {
    // the email and private key of a service account passed as an object, read from env vars
    // like on platforms without a key file; the adapter creates a JWT client from it.
    // GOOGLE_CLOUD_PROJECT_ID instead of GOOGLE_CLOUD_PROJECT, which the SDK reads by itself (see
    // AMBIENT_ENV); the SDK doesn't read env vars for the client email and private key.
    id: "gs:credentials",
    provider: Provider.GS,
    target: "real",
    requires: ["GOOGLE_CLOUD_PROJECT_ID", "GOOGLE_CLIENT_EMAIL", "GOOGLE_PRIVATE_KEY"],
    config: () => ({
      provider: Provider.GS,
      projectId: env.GOOGLE_CLOUD_PROJECT_ID,
      // without `type`, which the adapter then treats as a service account key
      credentials: { client_email: env.GOOGLE_CLIENT_EMAIL, private_key: env.GOOGLE_PRIVATE_KEY },
    }),
  },
  {
    // your own auth client, which the adapter passes on as is; for credential types other than a
    // service account key (e.g. workload identity federation) this is the way to go. The
    // projectId is required: the SDK doesn't get it from the auth client.
    id: "gs:auth-client",
    provider: Provider.GS,
    target: "real",
    requires: ["GOOGLE_APPLICATION_CREDENTIALS"],
    config: () => {
      const key = JSON.parse(fs.readFileSync(env.GOOGLE_APPLICATION_CREDENTIALS as string, "utf-8"));
      return {
        provider: Provider.GS,
        projectId: key.project_id,
        authClient: new JWT({
          email: key.client_email,
          key: key.private_key,
          scopes: ["https://www.googleapis.com/auth/cloud-platform"],
        }),
      };
    },
  },
  {
    // Application Default Credentials: the SDK finds the credentials by itself
    id: "gs:adc",
    provider: Provider.GS,
    target: "real",
    default: true,
    // in both lists on purpose: `requires` skips the scenario if the variable isn't set,
    // `ambientEnv` puts it back in process.env (where the SDK looks for it) during this scenario.
    // The project id is part of ADC too: the SDK takes it from GCLOUD_PROJECT or
    // GOOGLE_CLOUD_PROJECT first, and only then from the key file (then the gcloud CLI and the
    // metadata server). A key file contains the project id, so these two aren't needed here; if
    // they are set, they override the project id of the key file, as they do for users.
    requires: ["GOOGLE_APPLICATION_CREDENTIALS"],
    ambientEnv: ["GOOGLE_APPLICATION_CREDENTIALS", "GOOGLE_CLOUD_PROJECT", "GCLOUD_PROJECT"],
    config: () => ({ provider: Provider.GS }),
  },
];

export const scenarios: Array<ConfigScenario> = [...local, ...emulators, ...services];
