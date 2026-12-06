import { Provider, providerAliases } from "./types/general";

//  add new storage adapters here, one entry per canonical Provider value;
//  alternative names go in `providerAliases` in ./types/general
export const adapterClasses: { [id: string]: Array<string> } = {
  [Provider.S3]: ["AdapterS3", "@sab-js/adapter-s3"],

  [Provider.AWS]: ["AdapterAmazonS3", "@sab-js/adapter-amazon-s3"],

  [Provider.B2]: ["AdapterBackblazeB2", "@sab-js/adapter-backblaze-b2"],

  [Provider.B2_S3]: ["AdapterBackblazeS3", "@sab-js/adapter-backblaze-s3"],

  [Provider.MINIO]: ["AdapterMinio", "@sab-js/adapter-minio"],
  [Provider.MINIO_S3]: ["AdapterMinioS3", "@sab-js/adapter-minio-s3"],

  [Provider.R2]: ["AdapterCloudflareS3", "@sab-js/adapter-cloudflare-s3"],

  [Provider.CUBBIT]: ["AdapterCubbitS3", "@sab-js/adapter-cubbit-s3"],

  [Provider.GS]: ["AdapterGoogleCloud", "@sab-js/adapter-google-cloud"],

  [Provider.LOCAL]: ["AdapterLocal", "@sab-js/adapter-local"],

  [Provider.AZURE]: ["AdapterAzureBlob", "@sab-js/adapter-azure-blob"],
};

// or here for functional adapters
export const adapterFunctions: { [id: string]: Array<string> } = {
  b2f: ["AdapterBackblazeB2F", "@sab-js/adapter-backblaze-b2f"],
};

// The adapters used to be published under the @tweedegolf scope; returns the old package
// name so that projects that haven't switched to the @sab-js adapters yet keep working.
export function getLegacyPackageName(packageName: string): string {
  return packageName.replace("@sab-js/adapter-", "@tweedegolf/sab-adapter-");
}

export function getAvailableAdapters(): string {
  return Object.keys(adapterClasses)
    .concat(Object.keys(providerAliases))
    .concat(Object.keys(adapterFunctions))
    .reduce((acc: Array<string>, val: string) => {
      if (acc.findIndex((v) => v === val) === -1) {
        acc.push(val);
      }
      return acc;
    }, [])
    .sort()
    .join(", ");
}

/**
 * Resolves an alias like "cloudflare" to its canonical provider value ("r2");
 * returns the input unchanged if it isn't an alias.
 */
export function resolveProvider(provider: string): string {
  return providerAliases[provider] ?? provider;
}
