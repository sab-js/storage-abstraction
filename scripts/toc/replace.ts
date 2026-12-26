import fs from "fs";
import path from "path";

// Creates the table of contents of the README from the files in this folder, one file per
// column, and puts it between <!--start_toc--> and <!--end_toc--> in README.md. Line n of the
// table consists of line n of every file; a file with fewer lines gets empty cells.
//
// usage: npm run toc (also formats README.md with prettier)

const dir = path.join("scripts", "toc");
const columns = ["documentation.md", "adapter_api.md", "introspective_api.md", "storage_api.md"];

// the lines of a file; a newline at the end of the file doesn't start another line
function readLines(file: string): Array<string> {
  const lines = fs.readFileSync(path.join(dir, file), "utf8").split("\n");
  if (lines[lines.length - 1] === "") {
    lines.pop();
  }
  return lines;
}

const files = columns.map(readLines);
const numLines = Math.max(...files.map((lines) => lines.length));
const rows: Array<string> = [];
for (let i = 0; i < numLines; i++) {
  rows.push(files.map((lines) => lines[i] ?? "").join("|"));
}
const toc = rows.join("\n") + "\n";

const readme = fs.readFileSync("README.md", "utf8");
const result = /(<!--start_toc-->)([\s\S]*?)(<!--end_toc-->)/.exec(readme);
if (result === null) {
  console.error("README.md doesn't contain <!--start_toc--> and <!--end_toc-->");
  process.exit(1);
}
// a function as replacement, so that a "$" in the table has no special meaning
fs.writeFileSync(
  "README.md",
  readme.replace(result[2], () => `\n\n${toc}\n`)
);
