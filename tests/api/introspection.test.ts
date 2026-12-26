import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Provider } from "../../src/types/general";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] introspect the adapter`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);

    it("returns the provider", () => {
      assert.equal(sab.storage.getProvider(), scenario.provider);
      assert.equal(sab.storage.provider, scenario.provider);
    });

    it("returns the config and no config error", () => {
      assert.equal(typeof sab.storage.getConfig(), "object");
      assert.deepEqual(sab.storage.getConfig(), sab.storage.config);
      assert.equal(sab.storage.getConfigError(), null);
      assert.equal(sab.storage.configError, null);
    });

    if (scenario.provider !== Provider.LOCAL) {
      it("returns the service client", () => {
        assert.notEqual(sab.storage.getServiceClient(), undefined);
        assert.equal(sab.storage.getServiceClient(), sab.storage.serviceClient);
      });
    }

    it("sets and returns the selected bucket", () => {
      assert.equal(sab.storage.getSelectedBucket(), null);
      sab.storage.setSelectedBucket("sab-selected");
      assert.equal(sab.storage.getSelectedBucket(), "sab-selected");
      assert.equal(sab.storage.selectedBucket, "sab-selected");
      assert.equal(sab.storage.bucketName, "sab-selected");
      sab.storage.selectedBucket = null;
      assert.equal(sab.storage.getSelectedBucket(), null);
    });
  });
}
