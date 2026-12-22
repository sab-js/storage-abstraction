// Prints a fresh account SAS token for the azure:sas-token scenario, created from
// AZURE_STORAGE_ACCOUNT_NAME and AZURE_STORAGE_ACCOUNT_KEY.
//
// The token is valid for one hour, or for the number of days you pass as argument.
// A script can't set env vars in your shell, so export the output yourself:
//   export AZURE_STORAGE_SAS_TOKEN=$(npm run -s set-azure-sas-token)
// dotenv doesn't override env vars that are already set, so this also wins over a token in .env.
//
// For CI, create a token that lasts longer and store it as a secret of the real-services
// environment (gh reads the value from stdin):
//   npm run -s set-azure-sas-token -- 90 | gh secret set AZURE_STORAGE_SAS_TOKEN --env real-services
// A token signed with the account key can only be revoked by rotating that key.

import dotenv from "dotenv";
import { createAzureSasToken } from "../tests/helpers/azure_utils";

dotenv.config({ quiet: true });

const accountName = process.env["AZURE_STORAGE_ACCOUNT_NAME"];
const accountKey = process.env["AZURE_STORAGE_ACCOUNT_KEY"];

if (!accountName || !accountKey) {
  console.error("both AZURE_STORAGE_ACCOUNT_NAME and AZURE_STORAGE_ACCOUNT_KEY should be set");
  process.exit(1);
}

const days = process.argv[2];
let validFor: number | undefined;
if (typeof days !== "undefined") {
  const n = Number(days);
  if (!Number.isFinite(n) || n <= 0) {
    console.error(`the number of days should be a positive number, got "${days}"`);
    process.exit(1);
  }
  validFor = n * 24 * 60 * 60 * 1000;
}

console.log(createAzureSasToken(accountName, accountKey, validFor));
