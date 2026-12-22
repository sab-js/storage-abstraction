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
