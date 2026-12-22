import fs from "fs";
import os from "os";
import path from "path";

import {
  AccountSASPermissions,
  AccountSASResourceTypes,
  AccountSASServices,
  generateAccountSASQueryParameters,
  StorageSharedKeyCredential,
} from "@azure/storage-blob";

// Account SAS token for the blob service, valid for one hour unless you pass another duration in
// milliseconds; used for Azurite and by scripts/set_azure_sas_token.ts
export function createAzureSasToken(
  accountName: string,
  accountKey: string,
  validFor: number = 60 * 60 * 1000
): string {
  return generateAccountSASQueryParameters(
    {
      permissions: AccountSASPermissions.parse("rwdlacup"),
      resourceTypes: AccountSASResourceTypes.parse("sco").toString(),
      services: AccountSASServices.parse("b").toString(),
      startsOn: new Date(Date.now() - 5 * 60 * 1000),
      expiresOn: new Date(Date.now() + validFor),
    },
    new StorageSharedKeyCredential(accountName, accountKey)
  ).toString();
}

// DefaultAzureCredential falls back to the Azure CLI and the Azure Developer CLI if the configured
// way to log in isn't available, so if you are logged in with `az login` a scenario could pass
// with your own account. The scenarios that log in another way get an empty config directory for
// both CLIs (official env vars of these CLIs), so the CLIs aren't logged in during those
// scenarios. The directory is created once and removed when the tests are done.
let emptyCliConfigDir: string | null = null;
export function emptyCliConfig(): { [key: string]: string } {
  if (emptyCliConfigDir === null) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sab-empty-cli-config-"));
    process.on("exit", () => fs.rmSync(dir, { recursive: true, force: true }));
    emptyCliConfigDir = dir;
  }
  return { AZURE_CONFIG_DIR: emptyCliConfigDir, AZD_CONFIG_DIR: emptyCliConfigDir };
}
