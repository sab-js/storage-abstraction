// tests/helpers/probe.ts
import { HeadBucketCommand } from "@aws-sdk/client-s3";
import B2 from "backblaze-b2";
import fs from "fs";
import path from "path";
import { Storage } from "../../src/Storage";
import { Provider } from "../../src/types/general";

export interface Probe {
  exists(name: string): Promise<boolean>;
}

export function getBucketProbe(storage: Storage): Probe {
  const client = storage.getServiceClient();
  switch (storage.getProvider()) {
    case Provider.LOCAL:
      return {
        exists: async (n) => fs.existsSync(path.join(storage.getConfig().directory, n)),
      };
    case Provider.S3:
    case Provider.AWS:
    case Provider.B2_S3:
    case Provider.MINIO_S3:
    case Provider.CUBBIT:
    case Provider.R2:
      return {
        exists: (n) =>
          client.send(new HeadBucketCommand({ Bucket: n })).then(
            () => true,
            (e: any) => {
              if (e.$metadata?.httpStatusCode === 404) return false;
              throw e;
            }
          ),
      };
    case Provider.GCS:
    case Provider.GS:
      return { exists: async (n) => (await client.bucket(n).exists())[0] };
    case Provider.AZURE:
      return { exists: (n) => client.getContainerClient(n).exists() };
    case Provider.MINIO:
      return { exists: (n) => client.bucketExists(n) };
    case Provider.B2:
      return {
        // b2_list_buckets returns 200 with an empty list for unknown names; it doesn't throw
        exists: async (n) => {
          const { data } = await (client as B2).getBucket({ bucketName: n });
          return data.buckets.some((b: { bucketName: string }) => b.bucketName === n);
        },
      };
    default:
      throw new Error(`getBucketProbe: unsupported provider "${storage.getProvider()}"`);
  }
}
