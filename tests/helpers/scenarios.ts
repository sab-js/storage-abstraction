// The configurations the tests run with, grouped per provider. Every provider has a default
// scenario; Azure and Google Cloud have extra scenarios for their other ways to log in.
// Config strings aren't tested here: tests/unit/configString.test.ts checks that they are
// parsed into the same config objects that are used here.
//
// Which scenarios run is decided in getScenarios.ts; see there for TEST_PROVIDERS.

import fs from "fs";
import os from "os";
import path from "path";
import dotenv from "dotenv";
import { JWT } from "google-auth-library";
import {
  AccountSASPermissions,
  AccountSASResourceTypes,
  AccountSASServices,
  generateAccountSASQueryParameters,
  StorageSharedKeyCredential,
} from "@azure/storage-blob";
import { StorageAdapterConfig, Provider } from "../../src/types/general";

export type ConfigScenario = {
  // "<provider>" if a provider has one scenario, otherwise "<provider>:<method>", e.g.
  // "azure:sas-token"; the same id can exist for both targets
  id: string;
  provider: Provider;
  // "real": the real service, "emulator": a container in tests/emulators, "any": both
  target: "real" | "emulator" | "any";
  // the scenario that runs the full test suite for its provider; exactly one per provider and target
  default?: boolean;
  // env vars the scenario needs: a list of names that are all needed, or a list of such lists
  // of which one is enough (e.g. a connection string, or an account name and key). If they are
  // missing the scenario is skipped, or fails in strict mode (see getScenarios.ts)
  requires?: Array<string> | Array<Array<string>>;
  // credential env vars that the service SDKs read by themselves; these are removed from
  // process.env (see AMBIENT_ENV) and only set while this scenario runs
  ambientEnv?: Array<string>;
  // env vars that are set while this scenario runs; the original values are restored afterwards
  scenarioEnv?: () => { [key: string]: string };
  // known problem: the tests of this scenario run as "todo", so they don't fail the run
  todo?: string;
  // features the service (usually an emulator) doesn't support; the tests of a feature are
  // skipped with the reason given here
  // (publicBuckets: creating a public bucket, bucketIsPublic: checking if a bucket is public)
  limitations?: { signedUrls?: string; publicBuckets?: string; bucketIsPublic?: string };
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
const azuriteAccountKey =
  "Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==";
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
    config: () => ({
      provider: Provider.AZURE,
      connectionString: azuriteConnectionString,
    }),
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
    config: () => ({ provider: Provider.GS, apiEndpoint: gcsEndpoint, projectId: "test-project" }),
  },
];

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
// DefaultAzureCredential falls back to the Azure CLI and the Azure Developer CLI if the configured
// way to log in isn't available, so if you are logged in with `az login` a scenario could pass
// with your own account. The scenarios that log in another way get an empty config directory for
// both CLIs (official env vars of these CLIs), so the CLIs aren't logged in during those
// scenarios. The directory is created once and removed when the tests are done.
let emptyCliConfigDir: string | null = null;
function emptyCliConfig(): { [key: string]: string } {
  if (emptyCliConfigDir === null) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sab-empty-cli-config-"));
    process.on("exit", () => fs.rmSync(dir, { recursive: true, force: true }));
    emptyCliConfigDir = dir;
  }
  return { AZURE_CONFIG_DIR: emptyCliConfigDir, AZD_CONFIG_DIR: emptyCliConfigDir };
}

// the account name, followed by the env vars of the way to log in
const azureClientSecret = [
  "AZURE_STORAGE_ACCOUNT_NAME",
  "AZURE_TENANT_ID",
  "AZURE_CLIENT_ID",
  "AZURE_CLIENT_SECRET",
];
const azureFederatedToken = [
  "AZURE_STORAGE_ACCOUNT_NAME",
  "AZURE_TENANT_ID",
  "AZURE_CLIENT_ID",
  "AZURE_FEDERATED_TOKEN_FILE",
];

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
    // uses AZURE_STORAGE_CONNECTION_STRING if set, otherwise creates one from the account key,
    // in the same format as the connection strings of the Azure portal
    id: "azure:connection-string",
    provider: Provider.AZURE,
    target: "real",
    requires: [["AZURE_STORAGE_CONNECTION_STRING"], azureAccount],
    config: () => ({
      provider: Provider.AZURE,
      connectionString:
        env.AZURE_STORAGE_CONNECTION_STRING ||
        `DefaultEndpointsProtocol=https;AccountName=${env.AZURE_STORAGE_ACCOUNT_NAME};AccountKey=${env.AZURE_STORAGE_ACCOUNT_KEY};EndpointSuffix=core.windows.net`,
    }),
  },
  {
    // uses AZURE_STORAGE_SAS_TOKEN if set, otherwise creates a short-lived token from the
    // account key, so the scenario doesn't break when a stored token expires
    id: "azure:sas-token",
    provider: Provider.AZURE,
    target: "real",
    requires: [["AZURE_STORAGE_ACCOUNT_NAME", "AZURE_STORAGE_SAS_TOKEN"], azureAccount],
    config: () => ({
      provider: Provider.AZURE,
      accountName: env.AZURE_STORAGE_ACCOUNT_NAME,
      sasToken: azureSasToken(),
    }),
  },
  // Microsoft Entra ID: the config only has the account name and the adapter logs in with
  // DefaultAzureCredential, which tries several ways to log in. Each scenario below only gets
  // the env vars of its own way to log in (ambientEnv), so DefaultAzureCredential uses that one.
  // The identity needs a data role on the storage account, like Storage Blob Data Contributor.
  {
    // a service principal with a client secret
    id: "azure:client-secret",
    provider: Provider.AZURE,
    target: "real",
    requires: azureClientSecret,
    ambientEnv: azureClientSecret.slice(1),
    scenarioEnv: emptyCliConfig,
    config: () => ({ provider: Provider.AZURE, accountName: env.AZURE_STORAGE_ACCOUNT_NAME }),
  },
  {
    // workload identity federation, e.g. in Kubernetes with Azure Workload Identity
    id: "azure:federated-token",
    provider: Provider.AZURE,
    target: "real",
    requires: azureFederatedToken,
    ambientEnv: azureFederatedToken.slice(1),
    scenarioEnv: emptyCliConfig,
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
    // the content of the key file passed as an object; the adapter creates a JWT client from it
    id: "gs:credentials",
    provider: Provider.GS,
    target: "real",
    requires: ["GOOGLE_APPLICATION_CREDENTIALS"],
    config: () => {
      const key = JSON.parse(
        fs.readFileSync(env.GOOGLE_APPLICATION_CREDENTIALS as string, "utf-8")
      );
      return {
        provider: Provider.GS,
        projectId: key.project_id,
        credentials: { client_email: key.client_email, private_key: key.private_key },
      };
    },
  },
  {
    // your own auth client, which the adapter passes on as is; for credential types other than a
    // service account key (e.g. workload identity federation) this is the way to go
    id: "gs:auth-client",
    provider: Provider.GS,
    target: "real",
    requires: ["GOOGLE_APPLICATION_CREDENTIALS"],
    config: () => {
      const key = JSON.parse(
        fs.readFileSync(env.GOOGLE_APPLICATION_CREDENTIALS as string, "utf-8")
      );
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
    // `ambientEnv` puts it back in process.env (where the SDK looks for it) during this scenario
    requires: ["GOOGLE_APPLICATION_CREDENTIALS"],
    ambientEnv: ["GOOGLE_APPLICATION_CREDENTIALS", "GOOGLE_CLOUD_PROJECT", "GCLOUD_PROJECT"],
    config: () => ({ provider: Provider.GS }),
  },
];

// The account you're logged in with through the Azure CLI (`az login`). Whether you are logged
// in can't be detected from env vars, so this scenario is only part of the scenarios if
// AZURE_CLI_LOGGED_IN is "true". It gets no ambient env vars, so DefaultAzureCredential can only
// use the Azure CLI.
const azureCliLogin: ConfigScenario = {
  id: "azure:az-login",
  provider: Provider.AZURE,
  target: "real",
  requires: ["AZURE_STORAGE_ACCOUNT_NAME"],
  config: () => ({ provider: Provider.AZURE, accountName: env.AZURE_STORAGE_ACCOUNT_NAME }),
};

export const scenarios: Array<ConfigScenario> = [
  ...local,
  ...emulators,
  ...services,
  ...(env.AZURE_CLI_LOGGED_IN === "true" ? [azureCliLogin] : []),
];

// AZURE_STORAGE_SAS_TOKEN if set, otherwise a token created from the account key
function azureSasToken(): string {
  return (
    env.AZURE_STORAGE_SAS_TOKEN ||
    createAzureSasToken(
      env.AZURE_STORAGE_ACCOUNT_NAME as string,
      env.AZURE_STORAGE_ACCOUNT_KEY as string
    )
  );
}

// Account SAS token for the blob service, valid for one hour
function createAzureSasToken(accountName: string, accountKey: string): string {
  return generateAccountSASQueryParameters(
    {
      permissions: AccountSASPermissions.parse("rwdlacup"),
      resourceTypes: AccountSASResourceTypes.parse("sco").toString(),
      services: AccountSASServices.parse("b").toString(),
      startsOn: new Date(Date.now() - 5 * 60 * 1000),
      expiresOn: new Date(Date.now() + 60 * 60 * 1000),
    },
    new StorageSharedKeyCredential(accountName, accountKey)
  ).toString();
}
