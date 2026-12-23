// tests/helpers/fileExists.ts
import { HeadObjectCommand } from "@aws-sdk/client-s3";
import B2 from "backblaze-b2";
import fs from "fs";
import path from "path";
import { Storage } from "../../src/Storage";
import { Provider } from "../../src/types/general";

export interface FileProbe {
  exists(bucketName: string, fileName: string): Promise<boolean>;
}

export function getFileProbe(storage: Storage): FileProbe {
  const client = storage.getServiceClient();
  switch (storage.getProvider()) {
    case Provider.LOCAL:
      return {
        exists: async (b, f) => fs.existsSync(path.join(storage.getConfig().directory, b, f)),
      };
    case Provider.S3:
    case Provider.AWS:
    case Provider.B2_S3:
    case Provider.MINIO_S3:
    case Provider.CUBBIT:
    case Provider.R2:
      return {
        exists: (b, f) =>
          client.send(new HeadObjectCommand({ Bucket: b, Key: f })).then(
            () => true,
            (e: any) => {
              if (e.$metadata?.httpStatusCode === 404) return false;
              throw e;
            }
          ),
      };
    case Provider.GS:
      return { exists: async (b, f) => (await client.bucket(b).file(f).exists())[0] };
    case Provider.AZURE:
      return { exists: (b, f) => client.getContainerClient(b).getBlobClient(f).exists() };
    case Provider.MINIO:
      return {
        exists: (b, f) =>
          client.statObject(b, f).then(
            () => true,
            (e: any) => {
              if (e.code === "NotFound" || e.code === "NoSuchKey") return false;
              throw e;
            }
          ),
      };
    case Provider.B2:
    case Provider.B2F:
      return {
        // B2 has no "head file by name" call: resolve the bucket id, then list file names
        // starting at `f` and check whether the first hit is an exact match.
        exists: async (b, f) => {
          const b2 = client as B2;
          const { data: bucketData } = await b2.getBucket({ bucketName: b });
          const bucket = bucketData.buckets.find((x: { bucketName: string }) => x.bucketName === b);
          if (!bucket) return false;
          // startFileName/prefix/delimiter are supported at runtime but commented out
          // in src/types/backblaze-b2.d.ts, hence the cast
          const { data } = await b2.listFileNames({
            bucketId: bucket.bucketId,
            startFileName: f,
            // maxFileCount: 1,
            // delimiter: "",
            // prefix: "",
          } as any);
          return data.files.some((x: { fileName: string }) => x.fileName === f);
        },
      };
    default:
      throw new Error(`getFileProbe: unsupported provider "${storage.getProvider()}"`);
  }
}
