import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Provider } from "../../src/types/general";
import { getSuiteScenarios, scenarioOptions, useScenario } from "../helpers/getScenarios";

for (const scenario of getSuiteScenarios()) {
  describe(`[${scenario.id}] Storage API`, scenarioOptions(scenario), () => {
    const sab = useScenario(scenario);

    it("returns the adapter", () => {
      const adapter = sab.storage.getAdapter();
      assert.equal(adapter.getProvider(), scenario.provider);
    });

    it("switches to another adapter and back", () => {
      sab.storage.switchAdapter({ provider: Provider.LOCAL, directory: "tests/test_directory" });
      assert.equal(sab.storage.getProvider(), Provider.LOCAL);
      assert.equal(sab.storage.configError, null);
      sab.storage.switchAdapter(scenario.config());
      assert.equal(sab.storage.getProvider(), scenario.provider);
      assert.equal(sab.storage.configError, null);
    });
  });
}
