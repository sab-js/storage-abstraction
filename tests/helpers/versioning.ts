// Turns on versioning for a bucket, with the SDK of the provider: the API of the library has no
// versioning. Returns null if versioning is on, otherwise the reason why it can't be turned on,
// for a test to skip with.
import { PutBucketVersioningCommand } from "@aws-sdk/client-s3";
import { Storage } from "../../src/Storage";
import { Provider } from "../../src/types/general";
import { getErrorMessage } from "../../src/util";

export async function enableVersioning(storage: Storage, bucketName: string): Promise<null | string> {
  const client = storage.getServiceClient();
  try {
    switch (storage.getProvider()) {
      case Provider.S3:
      case Provider.AWS:
      case Provider.B2_S3:
      case Provider.MINIO_S3:
      case Provider.CUBBIT:
      case Provider.R2:
        await client.send(
          new PutBucketVersioningCommand({ Bucket: bucketName, VersioningConfiguration: { Status: "Enabled" } })
        );
        return null;
      case Provider.MINIO:
        await client.setBucketVersioning(bucketName, { Status: "Enabled" });
        return null;
      case Provider.GS:
        await client.bucket(bucketName).setMetadata({ versioning: { enabled: true } });
        return null;
      case Provider.B2:
      case Provider.B2F:
        // every Backblaze bucket keeps versions
        return null;
      case Provider.AZURE:
        return "on Azure versioning is a setting of the storage account, not of a container";
      default:
        return `${storage.getProvider()} has no versioning`;
    }
  } catch (e) {
    // e.g. Cloudflare R2: "PutBucketVersioning not implemented"; play.min.io: Access Denied
    return `could not turn on versioning: ${getErrorMessage(e).split("\n")[0]}`;
  }
}
