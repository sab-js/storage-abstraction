// Parses the overloaded arguments of the public API. These are pure functions: they don't know
// the selected bucket and don't call a provider. A bucket name that isn't passed is returned as
// `undefined`; checkBucket() (in AbstractAdapter, and in the functional adapters) then uses the
// selected bucket, or returns an error if no bucket is selected.

import { Options, StreamOptions } from "./types/general";

export type FileArgs = {
  bucketName: undefined | string;
  fileName: string;
  options: StreamOptions;
  error: null | string;
};

/**
 * For the functions that take (bucketName, fileName, options?) or (fileName, options?).
 * The options are copied, so a provider can change them without changing the caller's object.
 */
export const parseFileArgs = (arg1?: unknown, arg2?: unknown, arg3?: unknown): FileArgs => {
  let bucketName: undefined | string = undefined;
  let fileName: string;
  let options: unknown;

  if (typeof arg1 === "string" && typeof arg2 === "string") {
    [bucketName, fileName, options] = [arg1, arg2, arg3];
  } else if (typeof arg1 === "string") {
    [fileName, options] = [arg1, arg2];
  } else if (typeof arg2 === "string") {
    // (undefined, fileName, options), e.g. addFile() without a bucket name
    [fileName, options] = [arg2, arg3];
  } else {
    return { bucketName, fileName: "", options: {}, error: "Please provide a filename" };
  }

  if (typeof options !== "object" || options === null) {
    options = {};
  }
  return { bucketName, fileName, options: { ...(options as Options) }, error: null };
};

/**
 * For listFiles(), which takes (bucketName, numFiles?), (bucketName?) or (numFiles?).
 */
export const parseListFilesArgs = (
  arg1?: unknown,
  arg2?: unknown
): { bucketName: undefined | string; numFiles: number } => {
  let bucketName: undefined | string = undefined;
  let numFiles = 10000;

  if (typeof arg1 === "number") {
    numFiles = arg1;
  } else if (typeof arg1 === "string") {
    bucketName = arg1;
    if (typeof arg2 === "number") {
      numFiles = arg2;
    }
  }
  return { bucketName, numFiles };
};

/**
 * For createBucket(), which takes (bucketName?, options?) or (options?).
 */
export const parseCreateBucketArgs = (
  arg1?: unknown,
  arg2?: unknown
): { bucketName: undefined | string; options: Options } => {
  if (typeof arg1 === "string") {
    return { bucketName: arg1, options: isObject(arg2) ? { ...arg2 } : {} };
  }
  return { bucketName: undefined, options: isObject(arg1) ? { ...arg1 } : {} };
};

/**
 * The option `checkIfBucketExists: false` skips the check if the bucket exists; it saves a
 * request if you know the bucket exists. Without the option, `byDefault` decides: the setting
 * in the config of the adapter, see checkIfBucketExistsByDefault().
 */
export const shouldCheckIfBucketExists = (options: Options, byDefault: boolean = true): boolean =>
  typeof options.checkIfBucketExists === "boolean" ? options.checkIfBucketExists : byDefault;

/**
 * `checkIfBucketExists: false` in the config of an adapter skips the check for all calls that
 * don't pass the option themselves; from a config url the value is the string "false".
 */
export const checkIfBucketExistsByDefault = (config?: { checkIfBucketExists?: unknown }): boolean =>
  config?.checkIfBucketExists !== false && config?.checkIfBucketExists !== "false";

const isObject = (value: unknown): value is Options => typeof value === "object" && value !== null;
