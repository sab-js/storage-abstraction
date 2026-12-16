import { URL } from "url";
import { Provider, providerAliases } from "./types/general";
import {
  ParseUrlResult,
  ResultObject,
  ResultObjectBoolean,
  ResultObjectNumber,
} from "./types/result";

/**
 * Resolves an alias like "cloudflare" to its canonical provider value ("r2");
 * returns the input unchanged if it isn't an alias.
 */
export function resolveProvider(provider: string): string {
  return providerAliases[provider] ?? provider;
}

export const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  return String(error);
};

/**
 * @param {string} url
 * strips off the querystring of an url and returns it as an object
 *
 * Keys and values are URL decoded, so a value that contains "&" (like an Azure SAS token) can be
 * passed with encodeURIComponent(). A value may contain "=" (like an Azure connection string).
 */
export const parseQueryString = (url: string): { [id: string]: string } => {
  const options: { [id: string]: string } = {};
  const questionMark = url.indexOf("?");
  if (questionMark === -1) {
    return options;
  }
  for (const pair of url.substring(questionMark + 1).split("&")) {
    if (pair === "") {
      continue;
    }
    // split on the first "=" only
    const is = pair.indexOf("=");
    const key = is === -1 ? pair : pair.substring(0, is);
    const value = is === -1 ? "" : pair.substring(is + 1);
    options[decode(key)] = decode(value);
  }
  return options;
};

/**
 * @param params values from the query string of a config url, which are always strings
 * @param numberKeys keys whose value must be converted to a number
 * Converts "true" and "false" to booleans, and the values of `numberKeys` to numbers; other
 * values stay strings, because something that looks like a number (an id) may need to be a string.
 */
export const convertQueryValues = (
  params: { [id: string]: string },
  numberKeys: Array<string> = []
): { [id: string]: string | boolean | number } => {
  const result: { [id: string]: string | boolean | number } = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === "true" || value === "false") {
      result[key] = value === "true";
    } else if (numberKeys.includes(key) && value.trim() !== "" && !isNaN(Number(value))) {
      result[key] = Number(value);
    } else {
      result[key] = value;
    }
  }
  return result;
};

// decodes a URL encoded string; returns the string as is if it isn't valid URL encoding (e.g. a
// lone "%"), so that existing config strings with unencoded values keep working
const decode = (s: string): string => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/**
 * @param {string} url
 * Parses a config url string into fragments and parses the query string into a
 * key-value object.
 */
export const parseUrlStandard = (url: string, checkType = false): ParseUrlResult => {
  let parsed = null;
  let searchParams: null | { [id: string]: string } = null;

  if (isBlankString(url)) {
    return {
      value: null,
      error: "please provide a configuration url",
    };
  }

  try {
    parsed = new URL(url);
  } catch (e: unknown) {
    return { value: null, error: getErrorMessage(e) };
  }

  if (Object.keys(parsed.searchParams)) {
    searchParams = {};
    for (const [key, val] of parsed.searchParams) {
      searchParams[key] = val;
    }
  }

  return {
    value: {
      protocol: parsed.protocol,
      username: parsed.username,
      password: parsed.password,
      host: parsed.host,
      port: parsed.port,
      path: parsed.pathname || null,
      searchParams,
    },
    error: null,
  };
};

/**
 * @param {string} url
 * Parses a config url string into fragments and parses the query string into a
 * key-value object.
 */
export const parseUrl = (url: string, checkType = false): ParseUrlResult => {
  let protocol = null;
  let username = null;
  let password = null;
  let port = null;
  let path = null;
  let host = null;
  let searchParams = null;

  if (isBlankString(url)) {
    return {
      value: null,
      error: "please provide a configuration url",
    };
  }

  const p = url.indexOf("://");
  if (p === -1) {
    return {
      value: { protocol: url, username, password, host, port, path, searchParams },
      error: null,
    };
  }
  protocol = url.substring(0, p);
  if (checkType === true && Object.values(Provider).includes(protocol as Provider) === false) {
    return { value: null, error: `"${protocol}" is not a supported provider` };
  }

  let config = url.substring(p + 3);
  const questionMark = config.indexOf("?");

  // parse options
  if (questionMark !== -1) {
    searchParams = parseQueryString(url);
    config = config.substring(0, questionMark);
  }

  // look for the "@" after the query string has been removed: a value in the query string
  // may contain an "@"; use the last "@" because a secret may contain one, a bucket name can't
  const at = config.lastIndexOf("@");

  // get host (bucket name)
  if (at !== -1) {
    host = config.substring(at + 1);
    // remove port
    const colon = host.indexOf(":");
    if (colon !== -1) {
      port = host.substring(colon + 1);
      host = host.substring(0, colon);
    }
    if (isBlankString(host)) {
      host = null;
    }
    config = config.substring(0, at);
  }

  // get credentials
  const colon = config.indexOf(":");
  if (colon !== -1) {
    if (at === -1) {
      // no "@": "username:password:port"
      [username, password, port] = config.split(":");
      if (typeof port === "undefined") {
        port = null;
      }
    } else {
      // split on the first ":" only, the password may contain a ":"
      username = config.substring(0, colon);
      password = config.substring(colon + 1);
    }
  } else if (config !== "") {
    username = config;
  }
  // characters that would break the parsing (like a "?" in a password) can be URL encoded
  username = username === null ? null : decode(username);
  password = password === null ? null : decode(password);

  // remove path from port in case it hasn't been removed
  if (port !== null) {
    const slash = port.indexOf("/");
    if (slash !== -1) {
      path = port.substring(slash + 1);
      port = port.substring(0, slash);
    }
  }

  // remove path from bucketName in case it hasn't been removed
  if (host !== null) {
    const slash = host.indexOf("/");
    if (slash !== -1) {
      path = host.substring(slash + 1);
      host = host.substring(0, slash);
    }
  }

  return {
    value: { protocol, username, password, host, port, path, searchParams },
    error: null,
  };
};

/**
 * @param {string} s
 *
 * Parses a string that contains a radix prefix to a number
 *
 */
export const parseIntFromString = (s: string): number => {
  if (s.startsWith("0o")) {
    return parseInt(s, 8);
  }
  if (s.startsWith("0x") || s.startsWith("0X")) {
    return parseInt(s, 16);
  }
  if (s.startsWith("0b") || s.startsWith("0B")) {
    return parseInt(s, 2);
  }
  return parseInt(s);
};

export const parseMode = (mode: number | string): ResultObjectNumber => {
  // if mode is a number, parseMode assumes it is a decimal number
  if (typeof mode === "number") {
    if (mode < 0) {
      return {
        value: null,
        error: `The argument 'mode' must be a 32-bit unsigned integer or an octal string. Received ${mode}`,
      };
    }
    return { value: mode, error: null };
  }

  // mode is a string

  // e.g "0o755" (octal string)
  if (mode.startsWith("0o")) {
    return { value: parseInt(mode.substring(2), 8), error: null };
  }
  // e.g '511' (decimal)
  const i = parseInt(mode, 10);
  // quick fix for erroneously passed octal number as string (without 0o prefix)
  return { value: i > 511 ? 511 : i, error: null };
};

/**
 * @param {string} str
 *
 * Checks if the value of the name is not null or undefined
 */
export const isBlankString = (str: string): boolean => {
  return !str || /^\s*$/.test(str);
};

/**
 * @param {string} name
 *
 * Checks if the value of the name is not null, undefined or an empty string
 */
export const validateName = (name: string, type: string): null | string => {
  let error: null | string = null;
  if (name === null) {
    error = "Bucket name can not be `null`";
  } else if (name === "null") {
    error = 'Bucket name can not be the string "null"';
  } else if (typeof name === "undefined") {
    error = "Bucket name can not be `undefined`";
  } else if (name === "undefined") {
    error = 'Bucket name can not be the string "undefined"';
  } else if (isBlankString(name)) {
    error = "Bucket name can not be an empty string";
  } else if (type === Provider.AZURE && name.indexOf("_") !== -1) {
    error = "Bucket name can not contain underscores";
  }
  return error;
};
