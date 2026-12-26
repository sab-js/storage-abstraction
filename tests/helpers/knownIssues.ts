import { Provider } from "../../src/types/general";
import { ConfigScenario } from "./scenarios";

// Bugs in the adapters that the tests have found. Add an entry and pass knownIssue(scenario,
// "<issue>") as the options of an it(): the test then runs as "todo" for the providers listed
// here, so it doesn't fail the run. Remove the entry and the option when the bug is fixed.
//
// example:
//   numFiles: { providers: [Provider.LOCAL], reason: "listFiles ignores numFiles" },
const knownIssues: { [issue: string]: { providers: Array<Provider>; reason: string } } = {};

// options for it(): { todo } if the scenario's provider has this known issue
export function knownIssue(scenario: ConfigScenario, issue: string): { todo?: string } {
  const known = knownIssues[issue];
  return known?.providers.includes(scenario.provider) ? { todo: known.reason } : {};
}
