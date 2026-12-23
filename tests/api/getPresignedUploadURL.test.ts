import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import fs from "fs";
import { ok } from "../helpers/ok";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";
import { useBucket } from "../helpers/useBucket";
import { dataPath } from "../helpers/paths";
import { streamToBuffer } from "../helpers/streamToBuffer";
import { waitABit } from "../helpers/waitABit";
import { Provider } from "../../src/types/general";

type PresignedUpload = { [id: string]: any }; // eslint-disable-line

// How to upload a file with a presigned upload url differs per provider, see the README
async function upload(
  provider: Provider,
  presigned: PresignedUpload,
  fileName: string,
  body: Buffer
): Promise<Response> {
  const { url } = presigned;
  switch (provider) {
    // a presigned POST: a form with the fields that were signed, and the file
    case Provider.S3:
    case Provider.AWS: {
      const form = new FormData();
      for (const [field, value] of Object.entries(presigned.fields as object)) {
        form.append(field, value as string);
      }
      form.append("file", new Blob([new Uint8Array(body)]), fileName);
      return fetch(url, { method: "POST", body: form });
    }
    case Provider.AZURE:
      return fetch(url, {
        method: "PUT",
        body: new Uint8Array(body),
        headers: { "x-ms-blob-type": "BlockBlob" },
      });
    // the native B2 API: an upload url with an authorization token
    case Provider.B2:
    case Provider.B2F:
      return fetch(url, {
        method: "POST",
        body: new Uint8Array(body),
        headers: {
          Authorization: presigned.authToken,
          "X-Bz-File-Name": encodeURIComponent(fileName),
          "Content-Type": "image/jpeg",
          "X-Bz-Content-Sha1": crypto.createHash("sha1").update(body).digest("hex"),
        },
      });
    // a presigned PUT; Google Cloud signs the default content type application/octet-stream
    default:
      return fetch(url, {
        method: "PUT",
        body: new Uint8Array(body),
        headers: { "Content-Type": "application/octet-stream" },
      });
  }
}

for (const scenario of getSuiteScenarios()) {
  const options = scenario.limitations?.signedUrls
    ? { skip: scenario.limitations.signedUrls }
    : scenarioOptions(scenario);
  describe(`[${scenario.id}] get a presigned upload url`, options, () => {
    const sab = useScenario(scenario);
    const bucketName = useBucket(sab, scenario);

    it("returns an object with a url", async () => {
      const value = ok(await sab.storage.getPresignedUploadURL(bucketName, "upload.jpg"));
      assert.equal(typeof value.url, "string");
    });

    // the local adapter has no presigned upload urls, it returns an empty url
    if (scenario.provider === Provider.LOCAL) {
      return;
    }

    it("returns a url that uploads a file", async () => {
      const fileName = "uploaded.jpg";
      const body = await fs.promises.readFile(dataPath("image1.jpg"));
      const value = ok(await sab.storage.getPresignedUploadURL(bucketName, fileName));
      const response = await upload(scenario.provider, value, fileName, body);
      assert.ok(response.ok, `HTTP ${response.status}: ${await response.text()}`);

      const stream = ok(await sab.storage.getFileAsStream(bucketName, fileName));
      assert.ok((await streamToBuffer(stream)).equals(body));
    });

    // documented: an upload url of the native B2 API is valid for 24 hours, expiresIn is ignored
    if (scenario.provider !== Provider.B2 && scenario.provider !== Provider.B2F) {
      it(
        "returns a url that doesn't upload a file after it has expired",
        { skip: scenario.limitations?.expiredUrls },
        async () => {
          const fileName = "expired.jpg";
          const body = await fs.promises.readFile(dataPath("image1.jpg"));
          const value = ok(
            await sab.storage.getPresignedUploadURL(bucketName, fileName, { expiresIn: 1 })
          );
          await waitABit(3000);
          const response = await upload(scenario.provider, value, fileName, body);
          assert.equal(response.ok, false, `HTTP ${response.status}`);
          assert.equal(ok(await sab.storage.fileExists(bucketName, fileName)), false);
        }
      );
    }
  });
}
