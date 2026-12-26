import fs from "fs";
import { Readable } from "stream";
import { GetSignedUrlConfig, Storage as GoogleCloudStorage } from "@google-cloud/storage";
import { JWT } from "google-auth-library";
import { AbstractAdapter } from "./AbstractAdapter";
import { Options, StreamOptions, Provider } from "./types/general";
import { FileBufferParams, FileStreamParams } from "./types/add_file_params";
import {
  ResultObject,
  ResultObjectBoolean,
  ResultObjectBuckets,
  ResultObjectFiles,
  ResultObjectNumber,
  ResultObjectObject,
  ResultObjectStream,
} from "./types/result";
import { AdapterConfigGoogleCloud } from "./types/adapter_google_cloud";
import { getErrorMessage, parseUrl } from "./util";

// options for the constructor of @google-cloud/storage, or an error
type StorageOptionsResult =
  | { value: { [id: string]: any }; error: null } // eslint-disable-line
  | { value: null; error: string };

// the scopes that @google-cloud/storage requests by default
const SCOPES = [
  "https://www.googleapis.com/auth/iam",
  "https://www.googleapis.com/auth/cloud-platform",
  "https://www.googleapis.com/auth/devstorage.full_control",
];

export class AdapterGoogleCloud extends AbstractAdapter {
  protected _provider = Provider.GS;
  declare protected _config: AdapterConfigGoogleCloud;
  declare protected _client: GoogleCloudStorage;
  protected _configError: string | null = null;

  constructor(config: string | AdapterConfigGoogleCloud) {
    super(config);
    if (typeof config !== "string") {
      this._config = { ...config };
    } else {
      const { value, error } = parseUrl(config);
      if (value === null) {
        this._configError = `[configError] ${error}`;
      } else {
        const { protocol: provider, username: accessKeyId, host: bucketName, searchParams } = value;
        if (searchParams !== null) {
          this._config = { provider, ...searchParams };
        } else {
          this._config = { provider };
        }
        if (accessKeyId !== null) {
          this._config.accessKeyId = accessKeyId;
        }
        if (bucketName !== null) {
          this._config.bucketName = bucketName;
        }
      }
    }

    if (typeof this.config.bucketName !== "undefined") {
      this._bucketName = this.config.bucketName;
    }

    const { value: options, error } = this.getStorageOptions();
    if (error !== null) {
      // don't create a client: without credentials it would fall back to Application Default
      // Credentials and connect with a different account than the one that was configured
      this._configError = `[configError] ${error}`;
      return;
    }
    try {
      this._client = new GoogleCloudStorage(options);
    } catch (e) {
      this._configError = `[configError] ${getErrorMessage(e)}`;
      return;
    }
    this.enableSigning(options.authClient);
  }

  /**
   * @google-cloud/storage signs urls (getSignedURL, getPresignedUploadURL) with the key of the
   * auth client, but takes the email address of the service account from
   * GoogleAuth.getCredentials(). For an auth client that is passed in as `authClient`, that
   * method only looks in `jsonContent`, which only the deprecated options keyFilename, keyFile
   * and credentials fill in; signing then fails with "Unable to find credentials in current
   * environment". So for a JWT client, the one the adapter creates or your own, the adapter
   * puts its email address and key in `jsonContent`. Requests still use the JWT client.
   */
  private enableSigning(authClient: unknown): void {
    // not with instanceof JWT: the client may come from another copy of google-auth-library
    const jwt = authClient as { email?: unknown; key?: unknown } | undefined;
    if (typeof jwt?.email !== "string" || typeof jwt?.key !== "string") {
      return;
    }
    // since @google-cloud/storage 9 the GoogleAuth is on the transport
    const auth = this._client.storageTransport.authClient;
    if (auth.jsonContent === null) {
      auth.jsonContent = { client_email: jwt.email, private_key: jwt.key };
    }
  }

  /**
   * google-auth-library has deprecated the options keyFilename, keyFile and credentials, because
   * they accept any type of credential configuration, and some types make the library fetch URLs,
   * read files or run programs. For these options the adapter therefore creates the auth client
   * itself, as Google recommends: it only accepts service account keys and creates a JWT client
   * for them. A key without `type` counts as a service account key, like the credentials object
   * of @google-cloud/storage ({ client_email, private_key }); any other type is refused. Without these options the config is passed on as is: with `authClient` your own
   * client is used, otherwise Application Default Credentials.
   */
  private getStorageOptions(): StorageOptionsResult {
    const { keyFilename, keyFile, credentials, ...options } = this._config;
    const given = [
      typeof keyFilename !== "undefined" ? "keyFilename" : null,
      typeof keyFile !== "undefined" ? "keyFile" : null,
      typeof credentials !== "undefined" ? "credentials" : null,
      typeof options.authClient !== "undefined" ? "authClient" : null,
    ].filter((key) => key !== null);
    if (given.length === 0) {
      return { value: options, error: null };
    }
    if (given.length > 1) {
      return { value: null, error: `use only one of these options: ${given.join(", ")}` };
    }
    if (given[0] === "authClient") {
      return { value: options, error: null };
    }

    let key;
    if (typeof credentials !== "undefined") {
      key = credentials;
    } else {
      const file = (keyFilename ?? keyFile) as string;
      try {
        key = JSON.parse(fs.readFileSync(file, "utf-8"));
      } catch (e) {
        return { value: null, error: `could not read key file "${file}": ${getErrorMessage(e)}` };
      }
    }
    if (
      key === null ||
      typeof key !== "object" ||
      (typeof key.type !== "undefined" && key.type !== "service_account")
    ) {
      return {
        value: null,
        error: `${given[0]} only accepts a service account key, got type "${key?.type}"; for other credential types use Application Default Credentials or pass an authClient`,
      };
    }

    const authClient = new JWT({ scopes: options.scopes ?? SCOPES });
    try {
      // checks that client_email and private_key are present
      authClient.fromJSON(key);
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
    return { value: { ...options, authClient, projectId: options.projectId ?? key.project_id }, error: null };
  }

  // protected, called by methods of public API via AbstractAdapter

  protected override async _listBuckets(): Promise<ResultObjectBuckets> {
    try {
      const [buckets] = await this._client.getBuckets();
      return { value: buckets.map((b) => b.name), error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  }

  protected override async _createBucket(name: string, options: Options): Promise<ResultObject> {
    try {
      const bucket = this._client.bucket(name, options);
      const [exists] = await bucket.exists();
      if (exists) {
        return { value: null, error: "bucket exists" };
      }
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }

    try {
      await this._client.createBucket(name, options);
      if (options.public === true) {
        await this._client.bucket(name, options).makePublic();
      }
      // if (options.versioning === true) {
      //   await this._client.bucket(name).setMetadata({
      //     versioning: {
      //       enabled: true,
      //     },
      //   });
      // }
      return { value: "ok", error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  }

  protected override async _getPublicURL(
    bucketName: string,
    fileName: string,
    options: Options
  ): Promise<ResultObject> {
    try {
      const bucket = this._client.bucket(bucketName, options);
      const file = bucket.file(fileName);
      return { value: file.publicUrl(), error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  }

  protected override async _getSignedURL(
    bucketName: string,
    fileName: string,
    options: Options
  ): Promise<ResultObject> {
    const exp = new Date();
    if (typeof options.expiresIn !== "number") {
      exp.setUTCDate(exp.getUTCDate() + 7);
    } else {
      exp.setSeconds(exp.getSeconds() + options.expiresIn);
    }
    const expires = exp.valueOf();
    try {
      const file = this._client.bucket(bucketName).file(decodeURI(fileName));
      const url = (await file.getSignedUrl({ action: "read", expires }))[0];
      return { value: url, error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  }

  protected override async _getFileAsStream(
    bucketName: string,
    fileName: string,
    options: StreamOptions
  ): Promise<ResultObjectStream> {
    try {
      const file = this._client.bucket(bucketName).file(fileName);
      return { value: file.createReadStream(options as object), error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  }

  protected override async _removeFile(bucketName: string, fileName: string): Promise<ResultObject> {
    try {
      const file = this._client.bucket(bucketName).file(fileName);
      await this._client.bucket(bucketName).file(fileName).delete();
      return { value: "ok", error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  }

  protected override async _bucketIsPublic(bucketName: string): Promise<ResultObjectBoolean> {
    try {
      const bucket = this._client.bucket(bucketName);
      const [policy] = await bucket.iam.getPolicy({ requestedPolicyVersion: 3 });
      let isPublic = false;
      for (let i = 0; i < policy.bindings.length; i++) {
        const element = policy.bindings[i];
        if (element.role === "roles/storage.legacyBucketReader" && element.members.includes("allUsers")) {
          isPublic = true;
          break;
        }
      }
      return { value: isPublic, error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  }

  protected override async _addFile(params: FileBufferParams | FileStreamParams): Promise<ResultObject> {
    try {
      let readStream: Readable;
      if (typeof (params as FileBufferParams).buffer !== "undefined") {
        readStream = new Readable();
        readStream._read = (): void => {}; // _read is required but you can noop it
        readStream.push((params as FileBufferParams).buffer);
        readStream.push(null);
      } else if (typeof (params as FileStreamParams).stream !== "undefined") {
        readStream = (params as FileStreamParams).stream;
      }

      const file = this._client.bucket(params.bucketName as string).file(params.targetPath, params.options);
      const writeStream = file.createWriteStream(params.options);
      return new Promise((resolve) => {
        readStream
          .pipe(writeStream)
          .on("error", (e: Error) => {
            resolve({ value: null, error: getErrorMessage(e) });
          })
          .on("finish", async () => {
            resolve({ value: "ok", error: null });
          });
        writeStream.on("error", (e: Error) => {
          resolve({ value: null, error: getErrorMessage(e) });
        });
      });
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  }

  protected override async _listFiles(bucketName: string, numFiles: number): Promise<ResultObjectFiles> {
    try {
      const data = await this._client.bucket(bucketName).getFiles();
      let files: Array<[string, number]> = data[0].map((f) => [f.name, parseInt(f.metadata.size as string, 10)]);
      if (typeof numFiles === "number") {
        files = files.slice(0, numFiles);
      }
      return { value: files, error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  }

  protected override async _sizeOf(bucketName: string, fileName: string): Promise<ResultObjectNumber> {
    try {
      const file = this._client.bucket(bucketName).file(fileName);
      const [metadata] = await file.getMetadata();
      return { value: parseInt(metadata.size as string, 10), error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  }

  protected override async _bucketExists(name: string): Promise<ResultObjectBoolean> {
    try {
      const data = await this._client.bucket(name).exists();
      return { value: data[0], error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  }

  protected override async _fileExists(bucketName: string, fileName: string): Promise<ResultObjectBoolean> {
    try {
      const data = await this._client.bucket(bucketName).file(fileName).exists();
      // console.log(data);
      return { value: data[0], error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  }

  protected override async _deleteBucket(name: string): Promise<ResultObject> {
    try {
      const bucket = this._client.bucket(name);
      // On a bucket with versioning, the older versions stay in the bucket after clearBucket, and
      // Google Cloud only deletes an empty bucket. So they're removed before the bucket is
      // deleted; its history goes with the bucket anyway.
      const [metadata] = await bucket.getMetadata();
      if (metadata.versioning?.enabled === true) {
        await bucket.deleteFiles({ versions: true, force: true });
      }
      await bucket.delete();
      return { value: "ok", error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  }

  protected override async _clearBucket(name: string): Promise<ResultObject> {
    try {
      await this._client.bucket(name).deleteFiles({ force: true });
      return { value: "ok", error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  }

  protected override async _getPresignedUploadURL(
    bucketName: string,
    fileName: string,
    options: Options
  ): Promise<ResultObjectObject> {
    try {
      let expires = new Date();
      let offset = 5 * 60;
      if (typeof options.expiresIn !== "undefined") {
        offset = Number.parseInt(options.expiresIn, 10);
      }
      expires.setSeconds(expires.getSeconds() + offset);

      let version: "v2" | "v4" = "v4";
      if (typeof options.version !== "undefined") {
        version = options.version;
      }
      if (version !== "v2" && version !== "v4") {
        return { value: null, error: `${version} is not valid: version must be either 'v2' or 'v4'` };
      }

      let action: "write" | "read" | "delete" | "resumable" = "write";
      if (typeof options.action !== "undefined") {
        action = options.action;
      }
      if (action !== "write" && action !== "read" && action !== "delete" && action !== "resumable") {
        return {
          value: null,
          error: `${action} is not valid: action must be either 'write', 'read', 'delete' or 'resumable'`,
        };
      }

      let contentType = "application/octet-stream";
      if (typeof options.contentType !== "undefined") {
        contentType = options.contentType;
      }

      const config: GetSignedUrlConfig = { version, action, expires, contentType };
      // console.log("contentType", contentType);
      const [url] = await this._client.bucket(bucketName).file(fileName).getSignedUrl(config);
      return { value: { url }, error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  }

  //public

  override get config(): AdapterConfigGoogleCloud {
    return this._config as AdapterConfigGoogleCloud;
  }

  override getConfig(): AdapterConfigGoogleCloud {
    return this._config as AdapterConfigGoogleCloud;
  }

  override get serviceClient(): GoogleCloudStorage {
    return this._client as GoogleCloudStorage;
  }

  override getServiceClient(): GoogleCloudStorage {
    return this._client as GoogleCloudStorage;
  }
}
