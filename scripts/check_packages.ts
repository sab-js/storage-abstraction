import fs from "fs";
import path from "path";
import { builtinModules, createRequire } from "module";

// Checks the packages in the publish folder before they are published; run it after
// `npm run copy`. copy.ts decides per package which built files go in, so it's easy to miss
// a file or a dependency. For every package it checks that:
// - the files in `main` and `types` of its package.json exist, and a README.md (the one of the
//   Storage package is a copy of the root README.md, see copy_readme.ts)
// - every local import in dist (require("./...") in .js, from "./..." in .d.ts) points to a
//   file in the same package
// - every other import is a Node.js built-in module or a dependency in its package.json
// - the main file can be loaded
//
// Exits with code 1 if a check fails.
//
// usage: npm run check-packages

type PackageJson = {
  name: string;
  main?: string;
  types?: string;
  dependencies?: { [name: string]: string };
};

const builtins = new Set(builtinModules);

// "@scope/name/sub/path" -> "@scope/name", "name/sub/path" -> "name"
function packageName(specifier: string): string {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}

function isBuiltin(specifier: string): boolean {
  return specifier.startsWith("node:") || builtins.has(packageName(specifier));
}

function walk(dir: string): Array<string> {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

// the module specifiers that a built file imports
function imports(file: string): Array<string> {
  const code = fs.readFileSync(file, "utf8");
  const patterns = file.endsWith(".d.ts")
    ? [/\bfrom\s+"([^"]+)"/g, /\bimport\("([^"]+)"\)/g]
    : [/\brequire\("([^"]+)"\)/g];
  return patterns.flatMap((p) => [...code.matchAll(p)].map((m) => m[1]));
}

function resolvesLocally(file: string, specifier: string): boolean {
  const target = path.resolve(path.dirname(file), specifier);
  const candidates = file.endsWith(".d.ts")
    ? [`${target}.d.ts`, path.join(target, "index.d.ts")]
    : [target, `${target}.js`, path.join(target, "index.js")];
  return candidates.some((c) => fs.existsSync(c) && fs.statSync(c).isFile());
}

const dirs = fs
  .readdirSync("publish", { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join("publish", d.name, "package.json")))
  .map((d) => path.join("publish", d.name));

let problems = 0;

dirs.forEach((dir) => {
  const pkg: PackageJson = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
  const dependencies = new Set(Object.keys(pkg.dependencies || {}));
  const errors: Array<string> = [];

  for (const key of ["main", "types"] as const) {
    const file = pkg[key];
    if (typeof file === "undefined") {
      errors.push(`no "${key}" in package.json`);
    } else if (!fs.existsSync(path.join(dir, file))) {
      errors.push(`"${key}" file ${file} doesn't exist`);
    }
  }

  if (!fs.existsSync(path.join(dir, "README.md"))) {
    errors.push("no README.md");
  }

  const dist = path.join(dir, "dist");
  if (!fs.existsSync(dist)) {
    errors.push("no dist folder, run `npm run copy` first");
  } else {
    const files = walk(dist).filter((f) => f.endsWith(".js") || f.endsWith(".d.ts"));
    for (const file of files) {
      for (const specifier of new Set(imports(file))) {
        const where = `${path.relative(dir, file)}: "${specifier}"`;
        if (specifier.startsWith(".")) {
          if (!resolvesLocally(file, specifier)) {
            errors.push(`${where} points to a file that isn't in the package`);
          }
        } else if (!isBuiltin(specifier) && !dependencies.has(packageName(specifier))) {
          errors.push(`${where} isn't a dependency in package.json`);
        }
      }
    }
  }

  // load the main file; the dependencies are found in the node_modules folder of the root
  if (errors.length === 0 && typeof pkg.main !== "undefined") {
    try {
      createRequire(path.resolve(dir, "package.json"))(path.resolve(dir, pkg.main));
    } catch (e) {
      errors.push(`can't load ${pkg.main}: ${e instanceof Error ? e.message.split("\n")[0] : e}`);
    }
  }

  problems += errors.length;
  console.log(`${pkg.name}: ${errors.length === 0 ? "ok" : ""}`);
  errors.forEach((e) => console.log(`  [error] ${e}`));
});

if (problems > 0) {
  console.log(`\n${problems} problem(s) found`);
  process.exit(1);
}
