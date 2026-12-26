import fs from "fs";
import { FileHandle } from "fs/promises";
import B2 from "backblaze-b2";

import { Options, StreamOptions, Provider, IAdapter } from "./types/general";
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
import {
  AdapterConfigBackblazeB2,
  BackblazeB2Bucket,
  ResultObjectBucketB2,
  ResultObjectFileB2,
  ResultObjectFilesB2,
} from "./types/adapter_backblaze_b2";

import { getErrorMessage, parseUrl, validateName } from "./util";
import {
  FileArgs,
  parseCreateBucketArgs,
  parseFileArgs,
  parseListFilesArgs,
  shouldCheckIfBucketExists,
  checkIfBucketExistsByDefault,
} from "./arguments";

/**
 * Functional version of AdapterBackblazeB2: instead of a class that extends AbstractAdapter,
 * `createAdapter()` keeps the adapter's state in a closure and returns a plain object that
 * implements IAdapter.
 *
 * The file is organised in the same way as the class based adapters:
 * - parsing the config
 * - Backblaze B2 helpers (the private members of AdapterBackblazeB2)
 * - provider specific implementations (the protected `_methods` of AdapterBackblazeB2)
 * - generic argument and bucket checks, and the public API: the same logic as AbstractAdapter;
 *   only the pure argument parsing in ./arguments.ts is shared
 */

// the result of a check: the name of the bucket or an error
type BucketCheck = { bucketName: string; error: null } | { bucketName: null; error: string };
type FileCheck = Omit<FileArgs, "bucketName" | "error"> & BucketCheck;

type State = {
  config: AdapterConfigBackblazeB2;
  configError: null | string;
  client: B2;
  bucketName: null | string;
  authorized: boolean;
  versioning: boolean;
};

const parseConfig = (
  config: string | AdapterConfigBackblazeB2
): { config: AdapterConfigBackblazeB2; error: null | string } => {
  if (typeof config !== "string") {
    return { config: { ...config }, error: null };
  }

  const empty: AdapterConfigBackblazeB2 = { provider: Provider.B2F, applicationKeyId: "", applicationKey: "" };
  const { value, error } = parseUrl(config);
  if (value === null) {
    return { config: empty, error: `[configError] ${error}` };
  }

  const {
    protocol: provider,
    username: applicationKeyId,
    password: applicationKey,
    host: bucketName,
    searchParams,
  } = value;
  if (applicationKey === null || applicationKeyId === null) {
    return { config: empty, error: 'Please provide both a value for "applicationKey" and "applicationKeyId"' };
  }

  const conf: AdapterConfigBackblazeB2 = {
    provider,
    applicationKeyId,
    applicationKey,
    ...(searchParams === null ? {} : searchParams),
  };
  if (bucketName !== null) {
    conf.bucketName = bucketName;
  }
  return { config: conf, error: null };
};

const createAdapter = (config: string | AdapterConfigBackblazeB2): IAdapter => {
  const { config: conf, error: parseError } = parseConfig(config);

  const state: State = {
    config: conf,
    configError: parseError,
    client: null as unknown as B2,
    bucketName: typeof conf.bucketName === "string" ? conf.bucketName : null,
    authorized: false,
    versioning: conf.versioning === true || conf.versioning === "true",
  };

  if (state.configError === null) {
    try {
      state.client = new B2(state.config);
    } catch (e) {
      state.configError = `[configError] ${getErrorMessage(e)}`;
    }
  }

  // Backblaze B2 helpers

  const authorize = async (): Promise<ResultObject> => {
    if (state.authorized) {
      return { value: "ok", error: null };
    }
    try {
      await state.client.authorize();
      state.authorized = true;
      return { value: "ok", error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  };

  const getBucket = async (name: string): Promise<ResultObjectBucketB2> => {
    try {
      const { data } = await state.client.getBucket({ bucketName: name });
      if (data.buckets.length > 0) {
        const { bucketId, bucketName } = data.buckets[0];
        return { value: { id: bucketId, name: bucketName }, error: null };
      }
      return { value: null, error: `Could not find bucket "${name}"` };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  };

  const getUploadUrl = async (
    bucketId: string
  ): Promise<{ value: null | { uploadUrl: string; authorizationToken: string }; error: null | string }> => {
    try {
      const { data } = await state.client.getUploadUrl({ bucketId });
      if (typeof data.uploadUrl === "undefined") {
        return { value: null, error: data.message };
      }
      return { value: data, error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  };

  // Lists the files in a bucket; with `versioning` set to true all versions of every file are
  // listed. Pass a `prefix` to only list the files whose name starts with that prefix.
  const getFiles = async (
    bucketName: string,
    versioning: boolean = state.versioning,
    numFiles: number = 1000,
    prefix: string = ""
  ): Promise<ResultObjectFilesB2> => {
    const { value: bucket, error } = await getBucket(bucketName);
    if (bucket === null) {
      return { value: null, error: error ?? `Could not find bucket "${bucketName}"` };
    }

    try {
      // the typings require these, B2 itself doesn't; startFileId must be left out, B2 rejects ""
      const options = {
        bucketId: bucket.id,
        maxFileCount: numFiles,
        startFileName: "",
        startFileId: undefined as unknown as string,
        delimiter: undefined as unknown as string,
      };
      // backblaze-b2 doesn't pass `prefix` to b2_list_file_versions, so it is added to the
      // request data directly
      const { data } = versioning
        ? await state.client.listFileVersions({ ...options, axios: { data: { prefix } } })
        : await state.client.listFileNames({ ...options, prefix });
      return {
        value: data.files.map(
          ({
            fileId,
            fileName,
            contentType,
            contentLength,
          }: {
            fileId: string;
            fileName: string;
            contentType: string;
            contentLength: number;
          }) => ({ id: fileId, name: fileName, contentType, contentLength })
        ),
        error: null,
      };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  };

  const getFile = async (bucketName: string, name: string): Promise<ResultObjectFileB2> => {
    const { value: files, error } = await getFiles(bucketName, false, 1000, name);
    if (files === null) {
      return { value: null, error };
    }
    const file = files.find((f) => f.name === name);
    if (typeof file === "undefined") {
      return { value: null, error: `Could not find file '${name}' in bucket '${bucketName}'.` };
    }
    return { value: file, error: null };
  };

  // Provider specific implementations; these assume that the arguments have been checked
  // by the public API functions below.

  const _listBuckets = async (): Promise<ResultObjectBuckets> => {
    const { error } = await authorize();
    if (error !== null) {
      return { value: null, error };
    }
    try {
      const { data } = await state.client.listBuckets();
      return { value: data.buckets.map(({ bucketName }: BackblazeB2Bucket) => bucketName), error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  };

  const _createBucket = async (name: string, options: Options): Promise<ResultObject> => {
    const { error } = await authorize();
    if (error !== null) {
      return { value: null, error };
    }

    const { public: isPublic, ...rest } = options;
    let bucketType = "allPrivate";
    if (isPublic === true) {
      bucketType = "allPublic";
    } else if (typeof rest.bucketType !== "undefined") {
      bucketType = rest.bucketType;
    }
    if (bucketType !== "allPrivate" && bucketType !== "allPublic") {
      return {
        value: null,
        error: `Bucket type '${bucketType}' is not valid: must be either 'allPrivate' or 'allPublic'`,
      };
    }

    try {
      await state.client.createBucket({ ...rest, bucketName: name, bucketType });
      return { value: "ok", error: null };
    } catch (e) {
      // eslint-disable-next-line
      const message = (e as any)?.response?.data?.message;
      return { value: null, error: typeof message === "string" ? message : getErrorMessage(e) };
    }
  };

  const _clearBucket = async (name: string): Promise<ResultObject> => {
    const { error } = await authorize();
    if (error !== null) {
      return { value: null, error };
    }

    const { value: files, error: error2 } = await getFiles(name, true);
    if (files === null) {
      return { value: null, error: error2 };
    }

    try {
      await Promise.all(files.map(({ id, name }) => state.client.deleteFileVersion({ fileId: id, fileName: name })));
      return { value: "ok", error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  };

  const _deleteBucket = async (name: string): Promise<ResultObject> => {
    const { value: bucket, error } = await getBucket(name);
    if (bucket === null) {
      return { value: null, error };
    }
    try {
      await state.client.deleteBucket({ bucketId: bucket.id });
      return { value: "ok", error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  };

  const _bucketExists = async (name: string): Promise<ResultObjectBoolean> => {
    const { error } = await authorize();
    if (error !== null) {
      return { value: null, error };
    }
    const data = await getBucket(name);
    if (data.error === null) {
      return { value: true, error: null };
    } else if (data.error.startsWith("Could not find bucket")) {
      return { value: false, error: null };
    }
    return { value: null, error: data.error };
  };

  const _bucketIsPublic = async (name: string): Promise<ResultObjectBoolean> => {
    const { error } = await authorize();
    if (error !== null) {
      return { value: null, error };
    }
    try {
      const { data } = await state.client.listBuckets();
      const bucket = data.buckets.find((b: BackblazeB2Bucket) => b.bucketName === name);
      if (typeof bucket === "undefined") {
        return { value: null, error: `Could not find the bucket "${name}"` };
      }
      return { value: bucket.bucketType === "allPublic", error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  };

  const _listFiles = async (bucketName: string, numFiles: number): Promise<ResultObjectFiles> => {
    const { error } = await authorize();
    if (error !== null) {
      return { value: null, error };
    }
    const { value: files, error: error2 } = await getFiles(bucketName, state.versioning, numFiles);
    if (files === null) {
      return { value: null, error: error2 };
    }
    return { value: files.map((f) => [f.name, f.contentLength]), error: null };
  };

  const _sizeOf = async (bucketName: string, fileName: string): Promise<ResultObjectNumber> => {
    const { error } = await authorize();
    if (error !== null) {
      return { value: null, error };
    }
    const { value: file, error: error2 } = await getFile(bucketName, fileName);
    if (file === null) {
      return { value: null, error: error2 };
    }
    return { value: file.contentLength, error: null };
  };

  const _fileExists = async (bucketName: string, fileName: string): Promise<ResultObjectBoolean> => {
    const { error } = await authorize();
    if (error !== null) {
      return { value: null, error };
    }
    const { value: file, error: error2 } = await getFile(bucketName, fileName);
    if (file !== null) {
      return { value: true, error: null };
    }
    if (error2 !== null && error2.startsWith("Could not find file")) {
      return { value: false, error: null };
    }
    return { value: null, error: error2 };
  };

  const _addFile = async (params: FileBufferParams | FileStreamParams): Promise<ResultObject> => {
    const { error } = await authorize();
    if (error !== null) {
      return { value: null, error };
    }

    const { bucketName, targetPath } = params;
    const { value: bucket, error: error2 } = await getBucket(bucketName as string);
    if (bucket === null) {
      return { value: null, error: error2 };
    }
    const { value: upload, error: error3 } = await getUploadUrl(bucket.id);
    if (upload === null) {
      return { value: null, error: error3 };
    }

    const options = params.options ?? {};
    // these are options for the Storage API, not for Backblaze
    delete options.checkIfBucketExists;

    try {
      let buffer: undefined | Buffer;
      if (typeof (params as FileBufferParams).buffer !== "undefined") {
        buffer = (params as FileBufferParams).buffer;
      } else if (typeof (params as FileStreamParams).stream !== "undefined") {
        const chunks: Array<Buffer> = [];
        for await (const chunk of (params as FileStreamParams).stream) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        buffer = Buffer.concat(chunks);
      }
      if (typeof buffer === "undefined") {
        return { value: null, error: "Could not get file buffer" };
      }

      await state.client.uploadFile({
        uploadUrl: upload.uploadUrl,
        uploadAuthToken: upload.authorizationToken,
        fileName: targetPath,
        data: buffer,
        ...options,
      });
      return { value: "ok", error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  };

  const _getFileAsStream = async (
    bucketName: string,
    fileName: string,
    options: StreamOptions
  ): Promise<ResultObjectStream> => {
    const { error } = await authorize();
    if (error !== null) {
      return { value: null, error };
    }
    const { value: file, error: error2 } = await getFile(bucketName, fileName);
    if (file === null) {
      return { value: null, error: error2 };
    }

    const { start, end, checkIfBucketExists: _c, ...axiosOptions } = options;
    let range: undefined | string;
    if (typeof start !== "undefined" || typeof end !== "undefined") {
      range = `bytes=${start ?? 0}-${end ?? ""}`;
    }

    try {
      const { data } = await state.client.downloadFileById({
        fileId: file.id,
        responseType: "stream",
        axios: {
          headers: { "Content-Type": file.contentType, ...(range === undefined ? {} : { Range: range }) },
          ...axiosOptions,
        },
      });
      return { value: data, error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  };

  const _getPublicURL = async (bucketName: string, fileName: string, _options: Options): Promise<ResultObject> => {
    // the download url is only known after authorization
    const { error } = await authorize();
    if (error !== null) {
      return { value: null, error };
    }
    return { value: `${state.client.downloadUrl}/file/${bucketName}/${fileName}`, error: null };
  };

  const _getSignedURL = async (bucketName: string, fileName: string, options: Options): Promise<ResultObject> => {
    const { error } = await authorize();
    if (error !== null) {
      return { value: null, error };
    }
    const { value: bucket, error: error2 } = await getBucket(bucketName);
    if (bucket === null) {
      return { value: null, error: error2 };
    }

    let expiresIn = 300; // 5 minutes
    if (typeof options.expiresIn !== "undefined") {
      expiresIn = Number.parseInt(options.expiresIn, 10);
    }

    try {
      const {
        data: { authorizationToken },
      } = await state.client.getDownloadAuthorization({
        bucketId: bucket.id,
        fileNamePrefix: fileName,
        validDurationInSeconds: expiresIn,
      });
      return {
        value: `${state.client.downloadUrl}/file/${bucketName}/${fileName}?Authorization=${authorizationToken}`,
        error: null,
      };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  };

  const _removeFile = async (bucketName: string, fileName: string): Promise<ResultObject> => {
    const { error } = await authorize();
    if (error !== null) {
      return { value: null, error };
    }

    // list all versions of the file
    const { value: files, error: error2 } = await getFiles(bucketName, true, 1000, fileName);
    if (files === null) {
      return { value: null, error: error2 };
    }
    const versions = files.filter((f) => f.name === fileName);
    if (versions.length === 0) {
      return { value: null, error: `No file '${fileName}' found in bucket '${bucketName}'` };
    }

    // with versioning only the most recent version is removed, otherwise all versions
    const toDelete = state.versioning ? [versions[0]] : versions;
    try {
      await Promise.all(toDelete.map(({ id, name }) => state.client.deleteFileVersion({ fileId: id, fileName: name })));
      return { value: "ok", error: null };
    } catch (e) {
      return { value: null, error: getErrorMessage(e) };
    }
  };

  const _getPresignedUploadURL = async (
    bucketName: string,
    _fileName: string,
    _options: Options
  ): Promise<ResultObjectObject> => {
    const { error } = await authorize();
    if (error !== null) {
      return { value: null, error };
    }
    const { value: bucket, error: error2 } = await getBucket(bucketName);
    if (bucket === null) {
      return { value: null, error: error2 };
    }
    const { value: upload, error: error3 } = await getUploadUrl(bucket.id);
    if (upload === null) {
      return { value: null, error: error3 };
    }
    return { value: { url: upload.uploadUrl, authToken: upload.authorizationToken }, error: null };
  };

  // State of the adapter

  const getProvider = (): Provider => Provider.B2F;
  const getConfig = (): AdapterConfigBackblazeB2 => state.config;
  const getConfigError = (): null | string => state.configError;
  const getServiceClient = (): B2 => state.client;
  const getSelectedBucket = (): null | string => state.bucketName;
  const setSelectedBucket = (bucketName: null | string): void => {
    state.bucketName = bucketName;
  };

  // Generic argument and bucket checks, and the public API. This is the same logic as in
  // AbstractAdapter; it is repeated here on purpose, so that this example shows a complete
  // adapter without classes. The pure argument parsing is shared, see ./arguments.ts

  // `checkIfBucketExists: false` in the config skips the bucket check for all calls that work on
  // files, unless a call passes the option itself
  const checkByDefault = (): boolean => checkIfBucketExistsByDefault(state.config);

  // Uses the selected bucket if no name is passed. With `checkIfExists` also checks if the
  // bucket exists; this is the only place that returns an error for a missing bucket.
  const checkBucket = async (name: undefined | string, checkIfExists: boolean = true): Promise<BucketCheck> => {
    const configError = getConfigError();
    if (configError !== null) {
      return { bucketName: null, error: configError };
    }

    let bucketName = name;
    if (typeof bucketName === "undefined") {
      const selected = getSelectedBucket();
      if (selected === null) {
        return { bucketName: null, error: "No bucket selected." };
      }
      bucketName = selected;
    }

    if (checkIfExists) {
      const { value, error } = await _bucketExists(bucketName);
      if (error !== null) {
        return { bucketName: null, error };
      } else if (value === false) {
        return { bucketName: null, error: `No bucket '${bucketName}' found.` };
      }
    }
    return { bucketName, error: null };
  };

  const checkFile = async (bucketName: string, fileName: string): Promise<null | string> => {
    const { value, error } = await _fileExists(bucketName, fileName);
    if (error !== null) {
      return error;
    }
    if (value === false) {
      return `No file '${fileName}' found in bucket '${bucketName}'`;
    }
    return null;
  };

  // For the functions that operate on an existing file: parses the arguments, checks the
  // bucket and checks the file. By default the option `checkIfBucketExists` decides if the
  // bucket is checked.
  const checkBucketAndFile = async (args: Array<unknown>): Promise<FileCheck> => {
    const parsed = parseFileArgs(...args);
    if (parsed.error !== null) {
      return { ...parsed, bucketName: null, error: parsed.error };
    }
    const bucket = await checkBucket(parsed.bucketName, shouldCheckIfBucketExists(parsed.options, checkByDefault()));
    if (bucket.error !== null) {
      return { ...parsed, ...bucket };
    }
    const error = await checkFile(bucket.bucketName, parsed.fileName);
    if (error !== null) {
      return { ...parsed, bucketName: null, error };
    }
    return { ...parsed, ...bucket };
  };

  // public API: buckets

  const listBuckets = async (): Promise<ResultObjectBuckets> => {
    const configError = getConfigError();
    if (configError !== null) {
      return { value: null, error: configError };
    }
    return _listBuckets();
  };

  const bucketExists = async (name?: string): Promise<ResultObjectBoolean> => {
    const { bucketName, error } = await checkBucket(name, false);
    if (error !== null) {
      return { value: null, error };
    }
    return _bucketExists(bucketName);
  };

  const createBucket = async (
    ...args: [bucketName?: string, options?: Options] | [options?: Options]
  ): Promise<ResultObject> => {
    const { bucketName: name, options } = parseCreateBucketArgs(...args);
    const { bucketName, error } = await checkBucket(name, false);
    if (error !== null) {
      return { value: null, error };
    }
    const nameError = validateName(bucketName, getProvider());
    if (nameError !== null) {
      return { value: null, error: nameError };
    }

    const exists = await _bucketExists(bucketName);
    if (exists.error !== null) {
      return { value: null, error: exists.error };
    } else if (exists.value === true) {
      return { value: null, error: `Bucket '${bucketName}' already exists.` };
    }
    return _createBucket(bucketName, options);
  };

  const clearBucket = async (name?: string): Promise<ResultObject> => {
    const { bucketName, error } = await checkBucket(name);
    if (error !== null) {
      return { value: null, error };
    }
    return _clearBucket(bucketName);
  };

  const deleteBucket = async (name?: string): Promise<ResultObject> => {
    // resolve the selected bucket first, so the message below has the right name
    const resolved = await checkBucket(name, false);
    if (resolved.error !== null) {
      return { value: null, error: resolved.error };
    }
    const { bucketName, error } = await checkBucket(resolved.bucketName);
    if (error !== null) {
      // deleting a bucket that doesn't exist is not an error
      if (error === `No bucket '${resolved.bucketName}' found.`) {
        return { value: error, error: null };
      }
      return { value: null, error };
    }

    const cleared = await _clearBucket(bucketName);
    if (cleared.error !== null) {
      return { value: null, error: cleared.error };
    }
    const result = await _deleteBucket(bucketName);
    if (result.error === null && getSelectedBucket() === bucketName) {
      setSelectedBucket(null);
    }
    return result;
  };

  const bucketIsPublic = async (name?: string): Promise<ResultObjectBoolean> => {
    const { bucketName, error } = await checkBucket(name);
    if (error !== null) {
      return { value: null, error };
    }
    return _bucketIsPublic(bucketName);
  };

  // public API: files

  const listFiles = async (
    ...args: [bucketName?: string, numFiles?: number] | [numFiles?: number] | [bucketName?: string]
  ): Promise<ResultObjectFiles> => {
    const { bucketName: name, numFiles } = parseListFilesArgs(...args);
    // listFiles has no options, only the setting in the config applies
    const { bucketName, error } = await checkBucket(name, checkByDefault());
    if (error !== null) {
      return { value: null, error };
    }
    return _listFiles(bucketName, numFiles);
  };

  const addFile = async (params: FilePathParams | FileBufferParams | FileStreamParams): Promise<ResultObject> => {
    const parsed = parseFileArgs(params.bucketName, params.targetPath, params.options);
    if (parsed.error !== null) {
      return { value: null, error: parsed.error };
    }
    const { options } = parsed;
    const { bucketName, error } = await checkBucket(
      parsed.bucketName,
      shouldCheckIfBucketExists(options, checkByDefault())
    );
    if (error !== null) {
      return { value: null, error };
    }

    // a file from a path is passed to the provider as a stream
    if (typeof (params as FilePathParams).origPath !== "string") {
      return _addFile({ ...(params as FileBufferParams | FileStreamParams), bucketName, options });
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
      return await _addFile({
        bucketName,
        targetPath: params.targetPath,
        options,
        stream: fs.createReadStream(origPath),
      });
    } finally {
      await fh.close();
    }
  };

  const addFileFromPath = (params: FilePathParams): Promise<ResultObject> => addFile(params);
  const addFileFromBuffer = (params: FileBufferParams): Promise<ResultObject> => addFile(params);
  const addFileFromStream = (params: FileStreamParams): Promise<ResultObject> => addFile(params);

  const getFileAsStream = async (
    ...args:
      [bucketName: string, fileName: string, options?: StreamOptions] | [fileName: string, options?: StreamOptions]
  ): Promise<ResultObjectStream> => {
    const { bucketName, fileName, options, error } = await checkBucketAndFile(args);
    if (error !== null) {
      return { value: null, error };
    }
    return _getFileAsStream(bucketName, fileName, options);
  };

  const getPublicURL = async (
    ...args: [bucketName: string, fileName: string, options?: Options] | [fileName: string, options?: Options]
  ): Promise<ResultObject> => {
    const { bucketName, fileName, options, error } = await checkBucketAndFile(args);
    if (error !== null) {
      return { value: null, error };
    }

    // Cubbit and Cloudflare R2 can't tell if a bucket is public
    const provider = getProvider();
    if (options.noCheck !== true && provider !== Provider.CUBBIT && provider !== Provider.R2) {
      const result = await _bucketIsPublic(bucketName);
      if (result.error !== null) {
        return { value: null, error: result.error };
      }
      if (result.value === false) {
        return { value: null, error: `Bucket "${bucketName}" is not public!` };
      }
    }
    return _getPublicURL(bucketName, fileName, options);
  };

  const getSignedURL = async (
    ...args: [bucketName: string, fileName: string, options?: Options] | [fileName: string, options?: Options]
  ): Promise<ResultObject> => {
    const { bucketName, fileName, options, error } = await checkBucketAndFile(args);
    if (error !== null) {
      return { value: null, error };
    }
    return _getSignedURL(bucketName, fileName, options);
  };

  const sizeOf = async (
    ...args: [bucketName: string, fileName: string, options?: Options] | [fileName: string, options?: Options]
  ): Promise<ResultObjectNumber> => {
    const parsed = parseFileArgs(...args);
    if (parsed.error !== null) {
      return { value: null, error: parsed.error };
    }
    const { fileName } = parsed;
    const { bucketName, error } = await checkBucket(
      parsed.bucketName,
      shouldCheckIfBucketExists(parsed.options, checkByDefault())
    );
    if (error !== null) {
      return { value: null, error };
    }
    // Ask for the size right away instead of checking first if the file exists, that saves a
    // request. Only if that fails, check if the file exists: a missing file then gives the same
    // error on every provider.
    const result = await _sizeOf(bucketName, fileName);
    if (result.error === null) {
      return result;
    }
    const fileError = await checkFile(bucketName, fileName);
    return { value: null, error: fileError ?? result.error };
  };

  const fileExists = async (
    ...args: [bucketName: string, fileName: string, options?: Options] | [fileName: string, options?: Options]
  ): Promise<ResultObjectBoolean> => {
    const parsed = parseFileArgs(...args);
    if (parsed.error !== null) {
      return { value: null, error: parsed.error };
    }
    const { bucketName, error } = await checkBucket(
      parsed.bucketName,
      shouldCheckIfBucketExists(parsed.options, checkByDefault())
    );
    if (error !== null) {
      return { value: null, error };
    }
    return _fileExists(bucketName, parsed.fileName);
  };

  const removeFile = async (
    ...args: [bucketName: string, fileName: string, options?: Options] | [fileName: string, options?: Options]
  ): Promise<ResultObject> => {
    const parsed = parseFileArgs(...args);
    if (parsed.error !== null) {
      return { value: null, error: parsed.error };
    }
    const { fileName } = parsed;
    const { bucketName, error } = await checkBucket(
      parsed.bucketName,
      shouldCheckIfBucketExists(parsed.options, checkByDefault())
    );
    if (error !== null) {
      return { value: null, error };
    }

    // removing a file that doesn't exist is not an error; checking first is especially
    // necessary for Backblaze B2 with the S3 adapter
    const fileError = await checkFile(bucketName, fileName);
    if (fileError !== null) {
      if (fileError.startsWith(`No file '${fileName}' found in bucket`)) {
        return { value: fileError, error: null };
      }
      return { value: null, error: fileError };
    }
    return _removeFile(bucketName, fileName);
  };

  const getPresignedUploadURL = async (
    ...args: [bucketName: string, fileName: string, options?: Options] | [fileName: string, options?: Options]
  ): Promise<ResultObjectObject> => {
    const parsed = parseFileArgs(...args);
    if (parsed.error !== null) {
      return { value: null, error: parsed.error };
    }
    const { bucketName, error } = await checkBucket(
      parsed.bucketName,
      shouldCheckIfBucketExists(parsed.options, checkByDefault())
    );
    if (error !== null) {
      return { value: null, error };
    }
    return _getPresignedUploadURL(bucketName, parsed.fileName, parsed.options);
  };

  return {
    get provider() {
      return getProvider();
    },
    get config() {
      return getConfig();
    },
    get configError() {
      return getConfigError();
    },
    get serviceClient() {
      return getServiceClient();
    },
    get bucketName() {
      return getSelectedBucket();
    },
    set bucketName(bucketName: null | string) {
      setSelectedBucket(bucketName);
    },
    get selectedBucket() {
      return getSelectedBucket();
    },
    set selectedBucket(bucketName: null | string) {
      setSelectedBucket(bucketName);
    },
    getProvider,
    getConfig,
    getConfigError,
    getServiceClient,
    getSelectedBucket,
    setSelectedBucket,
    listBuckets,
    bucketExists,
    createBucket,
    clearBucket,
    deleteBucket,
    bucketIsPublic,
    listFiles,
    addFile,
    addFileFromPath,
    addFileFromBuffer,
    addFileFromStream,
    getFileAsStream,
    getPublicURL,
    getSignedURL,
    sizeOf,
    fileExists,
    removeFile,
    getPresignedUploadURL,
  };
};

export { createAdapter };
