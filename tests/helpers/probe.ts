// tests/helpers/probe.ts
import { HeadBucketCommand } from "@aws-sdk/client-s3";
import B2 from "backblaze-b2";
import fs from "fs";
import path from "path";
import { Storage } from "../../src/Storage";
import { Provider } from "../../src/types/general";

export interface Probe {
  bucketExists(name: string): Promise<boolean>;
}

export function getProbe(storage: Storage): Probe {
  const client = storage.getServiceClient();
  switch (storage.getProvider()) {
    case Provider.LOCAL:
      return {
        bucketExists: async (n) => fs.existsSync(path.join(storage.getConfig().directory, n)),
      };
    case Provider.S3:
    case Provider.AWS:
    case Provider.B2_S3:
    case Provider.MINIO_S3:
    case Provider.CUBBIT:
    case Provider.R2:
      return {
        bucketExists: (n) =>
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
      return { bucketExists: async (n) => (await client.bucket(n).exists())[0] };
    case Provider.AZURE:
      return { bucketExists: (n) => client.getContainerClient(n).exists() };
    case Provider.MINIO:
      return { bucketExists: (n) => client.bucketExists(n) };
    case Provider.B2:
      return {
        // b2_list_buckets returns 200 with an empty list for unknown names; it doesn't throw
        bucketExists: async (n) => {
          const { data } = await (client as B2).getBucket({ bucketName: n });
          return data.buckets.some((b: { bucketName: string }) => b.bucketName === n);
        },
      };
    default:
      throw new Error(`getProbe: unsupported provider "${storage.getProvider()}"`);
  }
}
