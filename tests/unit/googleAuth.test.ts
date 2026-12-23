// Checks how the Google Cloud adapter handles credentials, without network: for keyFilename,
// keyFile and credentials it creates a JWT client itself and only accepts service account keys,
// see getStorageOptions() in src/AdapterGoogleCloud.ts.

import fs from "fs";
import os from "os";
import path from "path";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { JWT } from "google-auth-library";
import { Storage } from "../../src/Storage";
import { Provider } from "../../src/types/general";

// creating a client doesn't check the private key, only signing a request does
const serviceAccountKey = {
  type: "service_account",
  project_id: "key-project",
  private_key_id: "key-id",
  private_key: "not-a-real-private-key",
  client_email: "sab-test@key-project.iam.gserviceaccount.com",
};

// a workload identity federation config: the type the adapter must refuse
const externalAccountConfig = {
  type: "external_account",
  audience: "//iam.googleapis.com/projects/1/locations/global/workloadIdentityPools/p/providers/p",
  subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
  token_url: "https://sts.googleapis.com/v1/token",
  credential_source: { url: "http://169.254.169.254/token" },
};

let dir: string;
let keyPath: string;
let externalPath: string;
let invalidJsonPath: string;
let noPrivateKeyPath: string;

before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "sab-google-auth-"));
  const write = (name: string, content: string) => {
    const file = path.join(dir, name);
    fs.writeFileSync(file, content);
    return file;
  };
  keyPath = write("key.json", JSON.stringify(serviceAccountKey));
  externalPath = write("external.json", JSON.stringify(externalAccountConfig));
  invalidJsonPath = write("invalid.json", "{ not json");
  const { private_key, ...noPrivateKey } = serviceAccountKey;
  noPrivateKeyPath = write("no-private-key.json", JSON.stringify(noPrivateKey));
});

after(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

// creates a Storage and returns it with the deprecation warnings that were logged meanwhile
function create(config: string | { [key: string]: unknown }): {
  storage: Storage;
  deprecationWarnings: Array<string>;
} {
  const warnings: Array<string> = [];
  const warn = console.warn;
  console.warn = (...args: Array<unknown>) => warnings.push(args.map(String).join(" "));
  try {
    const storage = new Storage(
      typeof config === "string" ? config : { provider: Provider.GS, ...config }
    );
    return { storage, deprecationWarnings: warnings.filter((w) => w.includes("deprecated")) };
  } finally {
    console.warn = warn;
  }
}

// the auth client that @google-cloud/storage uses
async function authClientOf(storage: Storage) {
  return storage.getServiceClient().authClient.getClient();
}

describe("Google Cloud credentials", () => {
  for (const [name, getConfig] of [
    ["keyFilename", () => ({ keyFilename: keyPath })],
    ["keyFile", () => ({ keyFile: keyPath })],
    ["credentials", () => ({ credentials: serviceAccountKey })],
    ["keyFilename in a config url", () => `gs://?keyFilename=${keyPath}`],
  ] as const) {
    it(`${name}: creates a JWT client for the service account, without deprecation warning`, async () => {
      const { storage, deprecationWarnings } = create(getConfig());
      assert.equal(storage.configError, null);
      assert.deepEqual(deprecationWarnings, []);
      const client = await authClientOf(storage);
      assert.ok(client instanceof JWT);
      assert.equal(client.email, serviceAccountKey.client_email);
      assert.equal(client.keyId, serviceAccountKey.private_key_id);
      assert.equal(await storage.getServiceClient().getProjectId(), "key-project");
    });
  }

  it("a projectId in the config wins over the one in the key", async () => {
    const { storage } = create({ keyFilename: keyPath, projectId: "config-project" });
    assert.equal(storage.configError, null);
    assert.equal(await storage.getServiceClient().getProjectId(), "config-project");
  });

  it("credentials without type: treated as a service account key", async () => {
    const { client_email, private_key } = serviceAccountKey;
    const { storage } = create({ credentials: { client_email, private_key }, projectId: "p" });
    assert.equal(storage.configError, null);
    const client = await authClientOf(storage);
    assert.ok(client instanceof JWT);
    assert.equal(client.email, client_email);
  });

  it("refuses a credential config that isn't a service account key", () => {
    for (const config of [{ keyFilename: externalPath }, { credentials: externalAccountConfig }]) {
      const { storage } = create(config);
      assert.match(storage.configError ?? "", /only accepts a service account key/);
      assert.match(storage.configError ?? "", /external_account/);
      assert.equal(storage.getServiceClient(), undefined, "no client is created");
    }
  });

  it("reports a key file that doesn't exist or isn't JSON", () => {
    const missing = create({ keyFilename: path.join(dir, "missing.json") }).storage;
    assert.match(missing.configError ?? "", /could not read key file/);
    const invalid = create({ keyFilename: invalidJsonPath }).storage;
    assert.match(invalid.configError ?? "", /could not read key file/);
  });

  it("reports a service account key without private key", () => {
    const { storage } = create({ keyFilename: noPrivateKeyPath });
    assert.match(storage.configError ?? "", /private_key/);
  });

  it("uses your own authClient as is", async () => {
    const own = new JWT({ email: "own@p.iam.gserviceaccount.com", key: "not-a-real-key" });
    const { storage } = create({ authClient: own, projectId: "p" });
    assert.equal(storage.configError, null);
    assert.equal(await authClientOf(storage), own);
  });

  it("refuses more than one credential option", () => {
    const own = new JWT({ email: "own@p.iam.gserviceaccount.com", key: "not-a-real-key" });
    const { storage } = create({ keyFilename: keyPath, authClient: own });
    assert.match(
      storage.configError ?? "",
      /use only one of these options: keyFilename, authClient/
    );
  });

  it("without credential options, the config is passed on as is (Application Default Credentials)", () => {
    const { storage, deprecationWarnings } = create({ projectId: "p" });
    assert.equal(storage.configError, null);
    assert.deepEqual(deprecationWarnings, []);
    assert.notEqual(storage.getServiceClient(), undefined);
  });
});
