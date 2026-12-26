import fs from "fs";
import { FileHandle } from "fs/promises";
import { AdapterConfig, IAdapter, Options, Provider, StreamOptions } from "./types/general";
import { FileBufferParams, FilePathParams, FileStreamParams } from "./types/add_file_params";
import {
  ResultObject,
  ResultObjectBoolean,
  ResultObjectBuckets,
  ResultObjectFiles,
  ResultObjectNumber,
  ResultObjectObject,
  ResultObjectStream,
} from "./types/result";
import { getErrorMessage, validateName } from "./util";
import {
  FileArgs,
  parseCreateBucketArgs,
  parseFileArgs,
  parseListFilesArgs,
  shouldCheckIfBucketExists,
  checkIfBucketExistsByDefault,
} from "./arguments";

// the result of a check: the name of the bucket or an error
type BucketCheck = { bucketName: string; error: null } | { bucketName: null; error: string };
type FileCheck = Omit<FileArgs, "bucketName" | "error"> & BucketCheck;

/**
 * Base class of the class adapters: a subclass implements the protected `_methods`. The public
 * API checks the arguments and the bucket (and the file), then calls the `_methods`; these can
 * assume that the arguments have been checked.
 */
export abstract class AbstractAdapter implements IAdapter {
  protected _provider: Provider = Provider.NONE;
  declare protected _config: AdapterConfig;
  declare protected _client: any;
  protected _configError: null | string = null;
  protected _bucketName: null | string = null;

  constructor(config: string | AdapterConfig) {}

  get provider(): Provider {
    return this._provider;
  }

  getProvider(): Provider {
    return this.provider;
  }

  get config(): AdapterConfig {
    return this._config;
  }

  getConfig(): AdapterConfig {
    return this.config;
  }

  get configError(): null | string {
    return this._configError;
  }

  getConfigError(): null | string {
    return this.configError;
  }

  // eslint-disable-next-line
  get serviceClient(): any {
    return this._client;
  }

  // eslint-disable-next-line
  getServiceClient(): any {
    return this._client;
  }

  setSelectedBucket(bucketName: null | string) {
    this._bucketName = bucketName;
  }

  getSelectedBucket(): null | string {
    return this._bucketName;
  }

  set selectedBucket(bucketName: null | string) {
    this._bucketName = bucketName;
  }

  get selectedBucket(): null | string {
    return this._bucketName;
  }

  set bucketName(bucketName: null | string) {
    this._bucketName = bucketName;
  }

  get bucketName(): null | string {
    return this._bucketName;
  }

  // checks

  // `checkIfBucketExists: false` in the config skips the bucket check for all calls that work on
  // files, unless a call passes the option itself
  private get checkIfBucketExistsByDefault(): boolean {
    return checkIfBucketExistsByDefault(this._config);
  }

  // Uses the selected bucket if no name is passed. With `checkIfExists` also checks if the
  // bucket exists; this is the only place that returns an error for a missing bucket.
  private async checkBucket(name: undefined | string, checkIfExists: boolean = true): Promise<BucketCheck> {
    const configError = this.getConfigError();
    if (configError !== null) {
      return { bucketName: null, error: configError };
    }

    let bucketName = name;
    if (typeof bucketName === "undefined") {
      const selected = this.getSelectedBucket();
      if (selected === null) {
        return { bucketName: null, error: "No bucket selected." };
      }
      bucketName = selected;
    }

    if (checkIfExists) {
      const { value, error } = await this._bucketExists(bucketName);
      if (error !== null) {
        return { bucketName: null, error };
      } else if (value === false) {
        return { bucketName: null, error: `No bucket '${bucketName}' found.` };
      }
    }
    return { bucketName, error: null };
  }

  private async checkFile(bucketName: string, fileName: string): Promise<null | string> {
    const { value, error } = await this._fileExists(bucketName, fileName);
    if (error !== null) {
      return error;
    }
    if (value === false) {
      return `No file '${fileName}' found in bucket '${bucketName}'`;
    }
    return null;
  }

  // For the functions that operate on an existing file: parses the arguments, checks the
  // bucket and checks the file. By default the option `checkIfBucketExists` decides if the
  // bucket is checked.
  private async checkBucketAndFile(args: Array<unknown>): Promise<FileCheck> {
    const parsed = parseFileArgs(...args);
    if (parsed.error !== null) {
      return { ...parsed, bucketName: null, error: parsed.error };
    }
    const bucket = await this.checkBucket(
      parsed.bucketName,
      shouldCheckIfBucketExists(parsed.options, this.checkIfBucketExistsByDefault)
    );
    if (bucket.error !== null) {
      return { ...parsed, ...bucket };
    }
    const error = await this.checkFile(bucket.bucketName, parsed.fileName);
    if (error !== null) {
      return { ...parsed, bucketName: null, error };
    }
    return { ...parsed, ...bucket };
  }

  // protected stubs

  protected abstract _listBuckets(): Promise<ResultObjectBuckets>;

  protected abstract _createBucket(name: string, options: Options): Promise<ResultObject>;

  protected abstract _clearBucket(name: string): Promise<ResultObject>;

  protected abstract _deleteBucket(name: string): Promise<ResultObject>;

  protected abstract _bucketExists(name: string): Promise<ResultObjectBoolean>;

  protected abstract _bucketIsPublic(name: string): Promise<ResultObjectBoolean>;

  protected abstract _listFiles(bucketName: string, numFiles: number): Promise<ResultObjectFiles>;

  protected abstract _sizeOf(bucketName: string, fileName: string): Promise<ResultObjectNumber>;

  protected abstract _addFile(params: FileBufferParams | FileStreamParams): Promise<ResultObject>;

  protected abstract _fileExists(bucketName: string, fileName: string): Promise<ResultObjectBoolean>;

  protected abstract _getFileAsStream(
    bucketName: string,
    fileName: string,
    options: StreamOptions
  ): Promise<ResultObjectStream>;

  protected abstract _getPublicURL(bucketName: string, fileName: string, options: Options): Promise<ResultObject>;

  protected abstract _getSignedURL(bucketName: string, fileName: string, options: Options): Promise<ResultObject>;

  protected abstract _removeFile(bucketName: string, fileName: string): Promise<ResultObject>;

  protected abstract _getPresignedUploadURL(
    bucketName: string,
    fileName: string,
    options: Options
  ): Promise<ResultObjectObject>;

  // public API: buckets

  public async listBuckets(): Promise<ResultObjectBuckets> {
    const configError = this.getConfigError();
    if (configError !== null) {
      return { value: null, error: configError };
    }
    return this._listBuckets();
  }

  public async bucketExists(name?: string): Promise<ResultObjectBoolean> {
    const { bucketName, error } = await this.checkBucket(name, false);
    if (error !== null) {
      return { value: null, error };
    }
    return this._bucketExists(bucketName);
  }

  public async createBucket(
    ...args: [bucketName?: string, options?: Options] | [options?: Options]
  ): Promise<ResultObject> {
    const { bucketName: name, options } = parseCreateBucketArgs(...args);
    const { bucketName, error } = await this.checkBucket(name, false);
    if (error !== null) {
      return { value: null, error };
    }
    const nameError = validateName(bucketName, this.getProvider());
    if (nameError !== null) {
      return { value: null, error: nameError };
    }

    const exists = await this._bucketExists(bucketName);
    if (exists.error !== null) {
      return { value: null, error: exists.error };
    } else if (exists.value === true) {
      return { value: null, error: `Bucket '${bucketName}' already exists.` };
    }
    return this._createBucket(bucketName, options);
  }

  public async clearBucket(name?: string): Promise<ResultObject> {
    const { bucketName, error } = await this.checkBucket(name);
    if (error !== null) {
      return { value: null, error };
    }
    return this._clearBucket(bucketName);
  }

  public async deleteBucket(name?: string): Promise<ResultObject> {
    // resolve the selected bucket first, so the message below has the right name
    const resolved = await this.checkBucket(name, false);
    if (resolved.error !== null) {
      return { value: null, error: resolved.error };
    }
    const { bucketName, error } = await this.checkBucket(resolved.bucketName);
    if (error !== null) {
      // deleting a bucket that doesn't exist is not an error
      if (error === `No bucket '${resolved.bucketName}' found.`) {
        return { value: error, error: null };
      }
      return { value: null, error };
    }

    const cleared = await this._clearBucket(bucketName);
    if (cleared.error !== null) {
      return { value: null, error: cleared.error };
    }
    const result = await this._deleteBucket(bucketName);
    if (result.error === null && this.getSelectedBucket() === bucketName) {
      this.setSelectedBucket(null);
    }
    return result;
  }

  public async bucketIsPublic(name?: string): Promise<ResultObjectBoolean> {
    const { bucketName, error } = await this.checkBucket(name);
    if (error !== null) {
      return { value: null, error };
    }
    return this._bucketIsPublic(bucketName);
  }

  // public API: files

  public async listFiles(
    ...args: [bucketName?: string, numFiles?: number] | [numFiles?: number] | [bucketName?: string]
  ): Promise<ResultObjectFiles> {
    const { bucketName: name, numFiles } = parseListFilesArgs(...args);
    // listFiles has no options, only the setting in the config applies
    const { bucketName, error } = await this.checkBucket(name, this.checkIfBucketExistsByDefault);
    if (error !== null) {
      return { value: null, error };
    }
    return this._listFiles(bucketName, numFiles);
  }

  public async addFile(params: FilePathParams | FileBufferParams | FileStreamParams): Promise<ResultObject> {
    const parsed = parseFileArgs(params.bucketName, params.targetPath, params.options);
    if (parsed.error !== null) {
      return { value: null, error: parsed.error };
    }
    const { options } = parsed;
    const { bucketName, error } = await this.checkBucket(
      parsed.bucketName,
      shouldCheckIfBucketExists(options, this.checkIfBucketExistsByDefault)
    );
    if (error !== null) {
      return { value: null, error };
    }

    // a file from a path is passed to the provider as a stream
    if (typeof (params as FilePathParams).origPath !== "string") {
      return this._addFile({ ...(params as FileBufferParams | FileStreamParams), bucketName, options });
    }

    const { origPath } = params as FilePathParams;
    let fh: FileHandle;
    try {
      // fails with a clear error if the file doesn't exist or can't be read
      fh = await fs.promises.open(origPath);
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
    try {
      return await this._addFile({
        bucketName,
        targetPath: params.targetPath,
        options,
        stream: fs.createReadStream(origPath),
      });
    } finally {
      await fh.close();
    }
  }

  public addFileFromPath(params: FilePathParams): Promise<ResultObject> {
    return this.addFile(params);
  }

  public addFileFromBuffer(params: FileBufferParams): Promise<ResultObject> {
    return this.addFile(params);
  }

  public addFileFromStream(params: FileStreamParams): Promise<ResultObject> {
    return this.addFile(params);
  }

  public async getFileAsStream(
    ...args:
      [bucketName: string, fileName: string, options?: StreamOptions] | [fileName: string, options?: StreamOptions]
  ): Promise<ResultObjectStream> {
    const { bucketName, fileName, options, error } = await this.checkBucketAndFile(args);
    if (error !== null) {
      return { value: null, error };
    }
    return this._getFileAsStream(bucketName, fileName, options);
  }

  public async getPublicURL(
    ...args: [bucketName: string, fileName: string, options?: Options] | [fileName: string, options?: Options]
  ): Promise<ResultObject> {
    const { bucketName, fileName, options, error } = await this.checkBucketAndFile(args);
    if (error !== null) {
      return { value: null, error };
    }

    // Cubbit and Cloudflare R2 can't tell if a bucket is public
    const provider = this.getProvider();
    if (options.noCheck !== true && provider !== Provider.CUBBIT && provider !== Provider.R2) {
      const result = await this._bucketIsPublic(bucketName);
      if (result.error !== null) {
        return { value: null, error: result.error };
      }
      if (result.value === false) {
        return { value: null, error: `Bucket "${bucketName}" is not public!` };
      }
    }
    return this._getPublicURL(bucketName, fileName, options);
  }

  public async getSignedURL(
    ...args: [bucketName: string, fileName: string, options?: Options] | [fileName: string, options?: Options]
  ): Promise<ResultObject> {
    const { bucketName, fileName, options, error } = await this.checkBucketAndFile(args);
    if (error !== null) {
      return { value: null, error };
    }
    return this._getSignedURL(bucketName, fileName, options);
  }

  public async sizeOf(
    ...args: [bucketName: string, fileName: string, options?: Options] | [fileName: string, options?: Options]
  ): Promise<ResultObjectNumber> {
    const parsed = parseFileArgs(...args);
    if (parsed.error !== null) {
      return { value: null, error: parsed.error };
    }
    const { fileName } = parsed;
    const { bucketName, error } = await this.checkBucket(
      parsed.bucketName,
      shouldCheckIfBucketExists(parsed.options, this.checkIfBucketExistsByDefault)
    );
    if (error !== null) {
      return { value: null, error };
    }
    // Ask for the size right away instead of checking first if the file exists, that saves a
    // request. Only if that fails, check if the file exists: a missing file then gives the same
    // error on every provider.
    const result = await this._sizeOf(bucketName, fileName);
    if (result.error === null) {
      return result;
    }
    const fileError = await this.checkFile(bucketName, fileName);
    return { value: null, error: fileError ?? result.error };
  }

  public async fileExists(
    ...args: [bucketName: string, fileName: string, options?: Options] | [fileName: string, options?: Options]
  ): Promise<ResultObjectBoolean> {
    const parsed = parseFileArgs(...args);
    if (parsed.error !== null) {
      return { value: null, error: parsed.error };
    }
    const { bucketName, error } = await this.checkBucket(
      parsed.bucketName,
      shouldCheckIfBucketExists(parsed.options, this.checkIfBucketExistsByDefault)
    );
    if (error !== null) {
      return { value: null, error };
    }
    return this._fileExists(bucketName, parsed.fileName);
  }

  public async removeFile(
    ...args: [bucketName: string, fileName: string, options?: Options] | [fileName: string, options?: Options]
  ): Promise<ResultObject> {
    const parsed = parseFileArgs(...args);
    if (parsed.error !== null) {
      return { value: null, error: parsed.error };
    }
    const { fileName } = parsed;
    const { bucketName, error } = await this.checkBucket(
      parsed.bucketName,
      shouldCheckIfBucketExists(parsed.options, this.checkIfBucketExistsByDefault)
    );
    if (error !== null) {
      return { value: null, error };
    }

    // removing a file that doesn't exist is not an error; checking first is especially
    // necessary for Backblaze B2 with the S3 adapter
    const fileError = await this.checkFile(bucketName, fileName);
    if (fileError !== null) {
      if (fileError.startsWith(`No file '${fileName}' found in bucket`)) {
        return { value: fileError, error: null };
      }
      return { value: null, error: fileError };
    }
    return this._removeFile(bucketName, fileName);
  }

  public async getPresignedUploadURL(
    ...args: [bucketName: string, fileName: string, options?: Options] | [fileName: string, options?: Options]
  ): Promise<ResultObjectObject> {
    const parsed = parseFileArgs(...args);
    if (parsed.error !== null) {
      return { value: null, error: parsed.error };
    }
    const { bucketName, error } = await this.checkBucket(
      parsed.bucketName,
      shouldCheckIfBucketExists(parsed.options, this.checkIfBucketExistsByDefault)
    );
    if (error !== null) {
      return { value: null, error };
    }
    return this._getPresignedUploadURL(bucketName, parsed.fileName, parsed.options);
  }
}
