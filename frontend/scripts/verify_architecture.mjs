import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "src");

function walkTsFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "test" || entry.name === "generated" || entry.name === "node_modules") {
        continue;
      }
      walkTsFiles(full, out);
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

function countMatches(files, regex) {
  let count = 0;
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    const matches = text.match(regex);
    if (matches) count += matches.length;
  }
  return count;
}

const tsFiles = walkTsFiles(SRC);
const mainLines = fs.readFileSync(path.join(SRC, "main.tsx"), "utf8").split(/\r?\n/).length;
const stylesCss = fs.readFileSync(path.join(SRC, "styles.css"), "utf8");
const importantCount = (stylesCss.match(/!important/g) ?? []).length;
const inlineStyleCount = countMatches(tsFiles, /style=\{\{/g);
const anyCount = countMatches(tsFiles, /\bas any\b|:\s*any\b/g);
const historyCount = countMatches(tsFiles, /history\.(pushState|replaceState)/g);
const newArrayCount = countMatches(tsFiles, /\bnew Array\(/g);

const checks = [
  { name: "generated openapi.json exists", ok: fs.existsSync(path.join(SRC, "generated/openapi.json")), actual: "present", limit: "present" },
  { name: "generated schema.ts exists", ok: fs.existsSync(path.join(SRC, "generated/schema.ts")), actual: "present", limit: "present" },
  {
    name: "tokens.css defines @theme and Preflight",
    ok: (() => {
      const tokens = fs.readFileSync(path.join(SRC, "styles/tokens.css"), "utf8");
      return tokens.includes("@theme") && tokens.includes("tailwindcss/preflight.css");
    })(),
    actual: "@theme+preflight",
    limit: "@theme+preflight",
  },
  {
    name: "legacy stylesheets wrapped in @layer components",
    ok: ["styles.css", "apex-product.css", "profile-sota.css"].every((f) =>
      fs.readFileSync(path.join(SRC, f), "utf8").trimStart().startsWith("@layer components"),
    ),
    actual: "layered",
    limit: "@layer components",
  },
  { name: "non-test `any` casts", ok: anyCount === 0, actual: anyCount, limit: 0 },
  { name: "manual history.pushState/replaceState", ok: historyCount === 0, actual: historyCount, limit: 0 },
  { name: "raw `new Array(` calls", ok: newArrayCount === 0, actual: newArrayCount, limit: 0 },
  { name: "main.tsx line ceiling", ok: mainLines <= 1135, actual: mainLines, limit: "<= 1135" },
  { name: "styles.css !important ceiling", ok: importantCount <= 8, actual: importantCount, limit: "<= 8" },
  { name: "inline style={{}} ceiling", ok: inlineStyleCount <= 12, actual: inlineStyleCount, limit: "<= 12" },
];

let failed = false;
for (const c of checks) {
  const status = c.ok ? "PASS" : "FAIL";
  console.log(`[${status}] ${c.name}: ${c.actual} (limit: ${c.limit})`);
  if (!c.ok) failed = true;
}

if (failed) {
  process.exit(1);
}
