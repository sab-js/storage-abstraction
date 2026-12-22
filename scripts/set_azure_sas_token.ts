// Prints a fresh account SAS token (valid for one hour) for the azure:sas-token scenario.
// A script can't set env vars in your shell, so export the output yourself:
//   export AZURE_STORAGE_SAS_TOKEN=$(npm run -s set-azure-sas-token)
// dotenv doesn't override env vars that are already set, so this also wins over a token in .env.

import dotenv from "dotenv";
import { createAzureSasToken } from "../tests/helpers/azure_utils";

dotenv.config({ quiet: true });

const accountName = process.env["AZURE_STORAGE_ACCOUNT_NAME"];
const accountKey = process.env["AZURE_STORAGE_ACCOUNT_KEY"];

if (!accountName || !accountKey) {
  console.error("both AZURE_STORAGE_ACCOUNT_NAME and AZURE_STORAGE_ACCOUNT_KEY should be set");
  process.exit(1);
}

console.log(createAzureSasToken(accountName, accountKey));
