import type { AuthClient } from "google-auth-library";
import { AdapterConfig } from "./general";

export interface AdapterConfigGoogleCloud extends AdapterConfig {
  // path to a service account key file; keyFile is an alias
  keyFilename?: string;
  keyFile?: string;
  // the content of a service account key file
  credentials?: { [id: string]: any }; // eslint-disable-line
  // your own auth client, e.g. a JWT or an ExternalAccountClient from google-auth-library
  authClient?: AuthClient;
  projectId?: string;
  scopes?: string | Array<string>;
}
