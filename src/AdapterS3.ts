import { AdapterAmazonS3 } from "./AdapterAmazonS3";
import { Provider } from "./types/general";

/**
 * Adapter for Amazon S3 and for services with an S3 compatible API that have no adapter of
 * their own: pass the `endpoint` of the service in the config. Apart from the provider it's the
 * same as AdapterAmazonS3. Cloudflare R2, Cubbit, MinIO and the S3 API of Backblaze B2 have their
 * own adapters, which handle where these services differ from Amazon S3 (public buckets and urls,
 * presigned uploads, versions).
 */
export class AdapterS3 extends AdapterAmazonS3 {
  protected override _provider = Provider.S3;
}
