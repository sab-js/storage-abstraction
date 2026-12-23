import fs from "fs";
import path from "path";
import { execSync } from "child_process";

// The root package.json is the single source of truth for dependency versions and the
// supported Node versions (`engines`); this script copies them over to the package.json
// files in the publish folder.
// The publish folders have no package-lock.json files because lock files are never
// published to npm.
//
// If the dependencies or engines of a package differ from the latest version published on npm and
// the version number hasn't been increased yet, the patch version is bumped so that the
// package can be published. Running this script again doesn't bump the version again.
//
// usage: npm run sync-deps

type Dependencies = { [key: string]: string };
type Engines = { [key: string]: string };

type PackageJson = {
  name: string;
  version: string;
  dependencies?: Dependencies;
  engines?: Engines;
};

type Published = { version: string; dependencies: Dependencies; engines: Engines };

// returns the latest published version, its dependencies and engines, or null if the
// package can't be found on npm (not published yet, or no network)
function getPublished(name: string): null | Published {
  try {
    let data = JSON.parse(
      execSync(`npm view ${name} version dependencies engines --json`, {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      })
    );
    // some npm versions wrap the result in an array
    if (Array.isArray(data)) {
      data = data[data.length - 1];
    }
    // npm view returns only the version string if the package has no dependencies or engines
    if (typeof data === "string") {
      return { version: data, dependencies: {}, engines: {} };
    }
    return {
      version: data.version,
      dependencies: data.dependencies || {},
      engines: data.engines || {},
    };
  } catch (e) {
    return null;
  }
}

// returns a negative number if a < b, 0 if a === b and a positive number if a > b
function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10));
  const pb = b.split(".").map((n) => parseInt(n, 10));
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) {
      return pa[i] - pb[i];
    }
  }
  return 0;
}

function sameEntries(a: Dependencies | Engines, b: Dependencies | Engines): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}

const root: PackageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
const rootDeps = root.dependencies || {};
const rootEngines = root.engines || {};

const dirs = fs
  .readdirSync("publish", { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join("publish", d.name, "package.json")))
  .map((d) => path.join("publish", d.name));

let warnings = 0;
const bumped: Array<string> = [];

dirs.forEach((dir) => {
  const file = path.join(dir, "package.json");
  const pkg: PackageJson = JSON.parse(fs.readFileSync(file, "utf8"));
  const deps = pkg.dependencies || {};
  const changes: Array<string> = [];

  Object.keys(deps).forEach((name) => {
    const version = rootDeps[name];
    if (typeof version === "undefined") {
      console.warn(`  [warning] ${file}: "${name}" is not a dependency in the root package.json`);
      warnings++;
    } else if (deps[name] !== version) {
      changes.push(`${name} ${deps[name]} -> ${version}`);
      deps[name] = version;
    }
  });

  if (!sameEntries(pkg.engines || {}, rootEngines)) {
    changes.push(`engines ${JSON.stringify(pkg.engines || {})} -> ${JSON.stringify(rootEngines)}`);
    if (Object.keys(rootEngines).length === 0) {
      delete pkg.engines;
    } else {
      pkg.engines = { ...rootEngines };
    }
  }

  const published = getPublished(pkg.name);
  if (published === null) {
    console.warn(`  [warning] ${pkg.name}: could not get the published version from npm`);
    warnings++;
  } else if (
    (!sameEntries(deps, published.dependencies) ||
      !sameEntries(pkg.engines || {}, published.engines)) &&
    compareVersions(pkg.version, published.version) <= 0
  ) {
    const [major, minor, patch] = published.version.split(".").map((n) => parseInt(n, 10));
    const version = `${major}.${minor}.${patch + 1}`;
    changes.push(`version ${pkg.version} -> ${version}`);
    bumped.push(`${dir} (${version})`);
    pkg.version = version;
  }

  if (changes.length > 0) {
    // 2 space indentation and a newline at the end, like npm and Prettier write it
    fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  }
  console.log(`${pkg.name}: ${changes.length === 0 ? "up to date" : changes.join(", ")}`);
});

if (bumped.length > 0) {
  console.log(
    `\nversion bumped, don't forget to update the changelog of:\n  ${bumped.join("\n  ")}`
  );
}

if (warnings > 0) {
  console.warn(`\n${warnings} warning(s), see above`);
}
