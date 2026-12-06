import { resolveProvider } from "../../src/adapters";
import { Provider } from "../../src/types/general";
import { emulatedProviders } from "./emulatorConfig";

/**
 * Returns the providers to run the tests for. Set TEST_PROVIDERS to a comma separated
 * list (e.g. "s3,azure") to select providers; otherwise all providers are tested, or
 * all providers that have an emulator if SAB_EMULATORS=true.
 */
export function getProviders(): Array<string> {
  if (process.env.TEST_PROVIDERS) {
    return process.env.TEST_PROVIDERS.split(",")
      .map((p) => resolveProvider(p.trim()))
      .filter((p) => p !== "");
  }
  if (process.env.SAB_EMULATORS === "true") {
    return [...emulatedProviders];
  }
  // dedupe: the Provider enum contains aliases with the same value
  return [...new Set(Object.values(Provider).filter((p) => p !== Provider.NONE))];
}
