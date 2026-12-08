import { resolveProvider } from "../../src/adapters";
import { StorageAdapterConfig, Provider } from "../../src/types/general";

// Configs for the local emulators in tests/emulators/docker-compose.yml; used by
// getConfig() when SAB_EMULATORS=true. Hosts and ports can be overridden with env vars.

// Providers that can be tested against an emulator
export const emulatedProviders = [
  Provider.LOCAL,
  Provider.S3,
  Provider.AWS,
  Provider.B2_S3,
  Provider.R2,
  Provider.CUBBIT,
  Provider.MINIO_S3,
  Provider.MINIO,
  Provider.AZURE,
  Provider.GS,
];

const s3Host = process.env.EMULATOR_S3_HOST || "127.0.0.1";
const s3Port = process.env.EMULATOR_S3_PORT || "9090";
const azuriteEndpoint = process.env.EMULATOR_AZURITE_ENDPOINT || "http://127.0.0.1:10000";
const gcsEndpoint = process.env.EMULATOR_GCS_ENDPOINT || "http://127.0.0.1:4443";
const siloHost = process.env.EMULATOR_SILO_HOST || "127.0.0.1";
const siloPort = process.env.EMULATOR_SILO_PORT || "9000";

// the S3 emulator accepts any credentials
const accessKeyId = "test";
const secretAccessKey = "test";
// root credentials of the Silo container, see MINIO_ROOT_USER/MINIO_ROOT_PASSWORD in docker-compose.yml
const siloAccessKey = "minioadmin";
const siloSecretKey = "minioadmin";
const region = "us-east-1";

// well-known Azurite development account, see https://github.com/Azure/Azurite#default-storage-account
const azuriteAccountName = "devstoreaccount1";
const azuriteAccountKey =
  "Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==";

export function getEmulatorConfig(provider: string): StorageAdapterConfig | string {
  provider = resolveProvider(provider);
  switch (provider) {
    case Provider.LOCAL:
      return { provider, directory: process.env.LOCAL_DIRECTORY || "tests/test_directory" };
    case Provider.S3:
    case Provider.AWS:
    case Provider.B2_S3:
    case Provider.R2:
    case Provider.CUBBIT:
      // these adapters use virtual-hosted style urls (bucket.host) by default, which S3Mock
      // doesn't handle (createBucket fails with "already exists"); the config is passed on
      // to the S3Client so we can force path style urls (host/bucket) here
      return {
        provider,
        endpoint: `http://${s3Host}:${s3Port}`,
        region,
        accessKeyId,
        secretAccessKey,
        forcePathStyle: true,
      };
    case Provider.MINIO_S3:
      return {
        provider,
        endpoint: `http://${siloHost}:${siloPort}`,
        region,
        accessKeyId: siloAccessKey,
        secretAccessKey: siloSecretKey,
      };
    case Provider.MINIO:
      return {
        provider,
        endPoint: siloHost,
        port: parseInt(siloPort, 10),
        useSSL: false,
        region,
        accessKey: siloAccessKey,
        secretKey: siloSecretKey,
      };
    case Provider.AZURE:
      return {
        provider,
        connectionString: `DefaultEndpointsProtocol=http;AccountName=${azuriteAccountName};AccountKey=${azuriteAccountKey};BlobEndpoint=${azuriteEndpoint}/${azuriteAccountName};`,
      };
    case Provider.GS:
      return { provider, apiEndpoint: gcsEndpoint, projectId: "test-project" };
    default:
      throw new Error(`getEmulatorConfig: no emulator available for provider "${provider}"`);
  }
}
