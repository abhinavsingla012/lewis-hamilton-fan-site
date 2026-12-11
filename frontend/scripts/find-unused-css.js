/**
 * Finds CSS rules whose selectors can never match, because they need a class that no
 * component, data file or library ever produces. Conservative by design: any word that
 * appears anywhere in src/ or public/index.html counts as a used class, and a template
 * prefix such as `flair-${x}` marks every `flair-*` class as used.
 *
 *   node scripts/find-unused-css.js           report only
 *   node scripts/find-unused-css.js --write   remove the dead selectors/rules in place
 */
const fs = require("fs");
const path = require("path");
const postcss = require("postcss");
const selectorParser = require("postcss-selector-parser");

const root = path.resolve(__dirname, "..");
const walk = (dir, test) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  if (entry.isDirectory()) return walk(full, test);
  return test(entry.name) ? [full] : [];
});

const sources = [
  ...walk(path.join(root, "src"), (name) => /\.(jsx?|tsx?)$/.test(name)),
  path.join(root, "public", "index.html"),
].map((file) => fs.readFileSync(file, "utf8")).join("\n");

const used = new Set(sources.match(/[A-Za-z_][\w-]*/g));
// Classes added at runtime by libraries rather than by our markup.
["lenis", "lenis-smooth", "lenis-stopped", "lenis-scrolling", "lenis-autoToggle"].forEach((cls) => used.add(cls));
const dynamicPrefixes = [...new Set([...sources.matchAll(/([A-Za-z][\w-]*-)\$\{/g)].map((m) => m[1]))];
const isUsed = (cls) => used.has(cls) || dynamicPrefixes.some((prefix) => cls.startsWith(prefix));

const deadClasses = (selector) => {
  const missing = [];
  selectorParser((sel) => sel.walkClasses((node) => { if (!isUsed(node.value)) missing.push(node.value); })).processSync(selector);
  return missing;
};

const write = process.argv.includes("--write");
let removedRules = 0;
let trimmedRules = 0;
const report = [];
for (const file of fs.readdirSync(path.join(root, "src")).filter((name) => name.endsWith(".css"))) {
  const full = path.join(root, "src", file);
  const ast = postcss.parse(fs.readFileSync(full, "utf8"), { from: full });
  ast.walkRules((rule) => {
    if (rule.parent?.type === "atrule" && /keyframes$/i.test(rule.parent.name)) return;
    const keep = [];
    const drop = [];
    for (const sel of rule.selectors) (deadClasses(sel).length ? drop : keep).push(sel);
    if (!drop.length) return;
    report.push(`${file}:${rule.source.start.line}  ${drop.join(", ")}${keep.length ? "  (kept: " + keep.join(", ") + ")" : ""}`);
    if (keep.length) { trimmedRules += 1; rule.selectors = keep; } else { removedRules += 1; rule.remove(); }
  });
  // Drop at-rules (media queries etc.) left empty by the removals.
  ast.walkAtRules((at) => { if (at.nodes && at.nodes.length === 0) at.remove(); });
  if (write) fs.writeFileSync(full, ast.toString());
}
console.log(report.join("\n"));
console.log(`\n${removedRules} rules ${write ? "removed" : "removable"}, ${trimmedRules} rules ${write ? "trimmed" : "trimmable"} (dead selectors in a list).`);
