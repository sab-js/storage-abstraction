import fs from "fs";
import path from "path";

// Copies README.md to the Storage package; that copy isn't in git. Runs after the build
// (npm run copy) and after creating the table of contents (npm run toc).
//
// usage: npm run copy-readme

fs.copyFileSync("README.md", path.join("publish", "Storage", "README.md"));
