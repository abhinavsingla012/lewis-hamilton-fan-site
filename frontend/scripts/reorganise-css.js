/**
 * One-off: regroups the legacy stylesheets into src/styles/<area>/<feature>.css by what each
 * rule styles, and checks that the move cannot change the cascade.
 *
 *   node scripts/reorganise-css.js          dry run: print the plan and any risky reorderings
 *   node scripts/reorganise-css.js --write  write src/styles/** and src/styles/index.js
 *
 * Safety check: moving rules between files changes their relative order. For every pair of
 * declarations-sets whose order flips, it reports the pair when both could match the same
 * element (same pseudo-element, compatible tag/id, a shared class, or classes that appear
 * together in a JSX className), have equal specificity and importance, and set the same
 * property (including shorthand/longhand pairs). Media queries are assumed to overlap.
 */
const fs = require("fs");
const path = require("path");
const postcss = require("postcss");
const parser = require("postcss-selector-parser");

const SRC = path.resolve(__dirname, "../src");

/** The order the browser receives them in today (index.js, App.js, then World Circuits). */
const SOURCES = [
  "index.css", "ui.css", "App.css", "Upgrade.css", "HeroWhite.css", "HeroDepth.css", "HeroEnvironment.css",
  "CircuitExperience.css", "TeamThemes.css", "LegacyChapter.css", "ChapterMarkers.css", "CarsChapter.css",
  "GalleryChapter.css", "RecordReactor.css", "SpatialV6.css", "ChapterWorlds.css", "ChapterFlair.css",
  "LegacyVault.css", "ThemeSweep.css", "Wayfinding.css", "TelemetryCursor.css", "LightsOut.css",
  "WorldCircuitCard.css", "WorldCircuits.css",
];

/** Output files, in load order. */
const TARGETS = [
  "base/reset.css", "base/tokens.css", "base/global.css", "base/ui.css",
  "shell/nav.css", "shell/hero.css", "shell/spatial.css",
  "chapters/common.css", "chapters/legacy.css", "chapters/world-circuits.css", "chapters/cars.css",
  "chapters/gallery.css", "chapters/records.css", "chapters/milestones.css", "chapters/tracks.css",
  "chapters/moment.css", "chapters/quotes.css", "chapters/victories.css", "chapters/footer.css",
  "effects/flair.css", "effects/theme-sweep.css", "effects/cursor.css", "effects/lights-out.css",
];

/** First token(s) of a class name → target. Longer keys win. */
const PREFIX = {
  "app-shell": "base/global.css", "chapter-slot": "base/global.css", "sr-only": "base/ui.css", ui: "base/ui.css",
  "site-nav": "shell/nav.css", wordmark: "shell/nav.css", menu: "shell/nav.css", nav: "shell/nav.css",
  "team-theme": "shell/nav.css", lc: "shell/nav.css", lap: "shell/nav.css", "era-strip": "shell/nav.css",
  hw: "shell/hero.css", hero: "shell/hero.css", cgb: "shell/hero.css",
  circuit: "shell/spatial.css", "back-to-circuit": "shell/spatial.css", "chapter-marker": "shell/spatial.css",
  marker: "shell/spatial.css",
  "chapter-flair": "effects/flair.css", flair: "effects/flair.css", "chapter-sweep": "shell/spatial.css",
  "chapter-kicker": "shell/spatial.css", "global-chapter-marker": "shell/spatial.css",
  chapter: "chapters/common.css", section: "chapters/common.css", "section-head": "chapters/common.css",
  statement: "chapters/common.css", global: "chapters/common.css", eyebrow: "chapters/common.css",
  legacy: "chapters/legacy.css", lv: "chapters/legacy.css", vault: "chapters/legacy.css", ascent: "chapters/legacy.css",
  wc: "chapters/world-circuits.css", world: "chapters/world-circuits.css",
  cars: "chapters/cars.css", car: "chapters/cars.css",
  issue: "chapters/gallery.css", gallery: "chapters/gallery.css", contact: "chapters/gallery.css",
  social: "chapters/gallery.css", artifact: "chapters/gallery.css",
  reactor: "chapters/records.css", record: "chapters/records.css", records: "chapters/records.css",
  spec: "chapters/records.css", odometer: "chapters/records.css", gauge: "chapters/records.css", dial: "chapters/records.css",
  milestone: "chapters/milestones.css", milestones: "chapters/milestones.css",
  track: "chapters/tracks.css", tracks: "chapters/tracks.css",
  moment: "chapters/moment.css", quote: "chapters/quotes.css", quotes: "chapters/quotes.css",
  archive: "chapters/victories.css", year: "chapters/victories.css", victory: "chapters/victories.css",
  win: "chapters/victories.css",
  footer: "chapters/footer.css",
  theme: "effects/theme-sweep.css", tcur: "effects/cursor.css", lo: "effects/lights-out.css", lights: "effects/lights-out.css",
};
const TAGS = { footer: "chapters/footer.css" };
const FILE_DEFAULT = {
  "index.css": "base/reset.css", "ui.css": "base/ui.css", "App.css": "base/global.css", "Upgrade.css": "chapters/victories.css",
  "HeroWhite.css": "shell/hero.css", "HeroDepth.css": "shell/hero.css", "HeroEnvironment.css": "shell/hero.css",
  "CircuitExperience.css": "shell/spatial.css", "TeamThemes.css": "base/tokens.css", "LegacyChapter.css": "chapters/legacy.css",
  "ChapterMarkers.css": "chapters/common.css", "CarsChapter.css": "chapters/cars.css", "GalleryChapter.css": "chapters/gallery.css",
  "RecordReactor.css": "chapters/records.css", "SpatialV6.css": "shell/spatial.css", "ChapterWorlds.css": "chapters/common.css",
  "ChapterFlair.css": "effects/flair.css", "LegacyVault.css": "chapters/legacy.css", "ThemeSweep.css": "effects/theme-sweep.css",
  "Wayfinding.css": "shell/nav.css", "TelemetryCursor.css": "effects/cursor.css", "LightsOut.css": "effects/lights-out.css",
  "WorldCircuitCard.css": "chapters/world-circuits.css", "WorldCircuits.css": "chapters/world-circuits.css",
};

const byPrefix = (cls) => {
  const parts = cls.split("-");
  for (let n = parts.length; n > 0; n -= 1) {
    const key = parts.slice(0, n).join("-");
    if (PREFIX[key]) return PREFIX[key];
  }
  return null;
};

/** Rightmost compound selector of a single (comma-free) selector. */
const compounds = (selector) => {
  const out = [[]];
  parser((root) => root.first.each((node) => {
    if (node.type === "combinator") out.push([]);
    else out[out.length - 1].push(node);
  })).processSync(selector);
  return out;
};

const classesIn = (nodes) => {
  const found = [];
  for (const node of nodes) {
    if (node.type === "class") found.push(node.value);
    if (node.type === "pseudo" && node.nodes) node.nodes.forEach((sel) => sel.walkClasses((c) => { found.push(c.value); }));
  }
  return found;
};

const classify = (selector, file, decls) => {
  if (decls.length && decls.every((d) => d.prop.startsWith("--")) && /^(:root|\[data-team-theme|:root,)/.test(selector.trim())) return "base/tokens.css";
  if (/^(:root|\*|html|body|::selection|#root)/.test(selector.trim()) && !/\.\w/.test(selector)) {
    return file === "index.css" ? "base/reset.css" : file === "TeamThemes.css" && selector.includes("selection") ? "base/global.css" : "base/global.css";
  }
  const parts = compounds(selector);
  // A selector that names a specific chapter anywhere belongs to that chapter
  // (e.g. ".tracks-world .section-head h2"); otherwise the subject decides.
  const hits = [];
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    for (const cls of classesIn(parts[i])) {
      if (cls.startsWith("is-")) continue;
      const hit = byPrefix(cls);
      if (hit) hits.push(hit);
    }
    const tag = parts[i].find((n) => n.type === "tag");
    if (tag && TAGS[tag.value]) hits.push(TAGS[tag.value]);
  }
  // Naming several chapters (":is(.tracks-world, .quotes-world)"): use the one loaded last, so the
  // rule still comes after each chapter's own rules, as it did in the old shared stylesheet.
  const chapters = hits.filter((t) => t.startsWith("chapters/") && t !== "chapters/common.css");
  if (chapters.length) return chapters.sort((a, b) => TARGETS.indexOf(b) - TARGETS.indexOf(a))[0];
  if (hits.length) return hits[0];
  return FILE_DEFAULT[file];
};

// ---------------------------------------------------------------------------------------------
// Specificity / overlap / property-conflict helpers for the safety check.
const specificity = (selector) => specificityOf(selector).join(",");
const specificityOf = (selector) => {
  const s = [0, 0, 0];
  const visit = (container) => container.each((node) => {
    if (node.type === "id") s[0] += 1;
    else if (node.type === "class" || node.type === "attribute") s[1] += 1;
    else if (node.type === "tag") s[2] += 1;
    else if (node.type === "pseudo") {
      if (node.value.startsWith("::") || [":before", ":after", ":first-line", ":first-letter"].includes(node.value)) s[2] += 1;
      else if (node.value === ":where") { /* zero */ }
      else if ([":is", ":not", ":has"].includes(node.value)) {
        const best = node.nodes.map((sel) => specificityOf(String(sel))).sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2])[0] || [0, 0, 0];
        s[0] += best[0]; s[1] += best[1]; s[2] += best[2];
      } else s[1] += 1;
    }
  });
  parser((root) => visit(root.first)).processSync(selector);
  return s;
};

const jsx = fs.readdirSync(SRC, { recursive: true }).filter((f) => /\.(jsx?)$/.test(f)).map((f) => fs.readFileSync(path.join(SRC, f), "utf8")).join("\n");
const together = new Set();
for (const m of jsx.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\}|\{([^}]*)\})/g)) {
  const tokens = [...new Set((m[1] || m[2] || m[3] || "").match(/[a-zA-Z][\w-]*/g) || [])];
  for (const a of tokens) for (const b of tokens) if (a !== b) together.add(`${a}|${b}`);
}

/* Page zones: rules in different zones style separate DOM subtrees and can never match the same
   element. Chapter-common and flair rules live inside every chapter ("ch:*"); the wrappers that
   contain everything are ignored. */
const WRAPPERS = new Set(["app-shell", "circuit-runway", "circuit-viewport", "circuit-chapters", "chapter-slot", "circuit-hero-shell", "spatial-experience"]);
const ZONE = { "shell/nav.css": "nav", "shell/hero.css": "hero", "shell/spatial.css": "map", "effects/cursor.css": "cursor", "effects/lights-out.css": "intro", "effects/theme-sweep.css": "sweep", "chapters/common.css": "ch:*", "effects/flair.css": "ch:*" };
const zoneOf = (cls) => {
  if (cls.startsWith("flair-")) { const ch = byPrefix(cls.slice(6)); if (ch && ch.startsWith("chapters/")) return `ch:${ch}`; }
  const target = byPrefix(cls);
  if (!target) return null;
  return ZONE[target] || (target.startsWith("chapters/") ? `ch:${target}` : null);
};
const domainOf = (selector) => {
  const all = compounds(selector).flatMap((nodes) => classesIn(nodes)).filter((c) => !WRAPPERS.has(c) && !c.startsWith("is-"));
  const zones = new Set(all.map(zoneOf).filter(Boolean));
  // A rule scoped to a specific chapter only reaches that chapter, even if it also names a shared piece.
  if ([...zones].some((z) => z.startsWith("ch:") && z !== "ch:*")) zones.delete("ch:*");
  return zones;
};
const zonesMeet = (a, b) => a === b || (a === "ch:*" && b.startsWith("ch:")) || (b === "ch:*" && a.startsWith("ch:"));

const isTags = (nodes) => {
  const is = nodes.find((n) => n.type === "pseudo" && n.value === ":is");
  if (!is) return null;
  const tags = is.nodes.map((sel) => (sel.nodes.length === 1 && sel.nodes[0].type === "tag" ? sel.nodes[0].value : null));
  return tags.every(Boolean) ? tags : null;
};
const subject = (selector) => {
  const last = compounds(selector).at(-1);
  const pick = (type) => last.filter((n) => n.type === type).map((n) => n.value);
  return {
    classes: classesIn(last.filter((n) => n.type === "class")),
    // ":is(section, footer)" in the subject limits it to those tags just like a plain tag would.
    tags: pick("tag").length ? pick("tag") : isTags(last),
    id: pick("id")[0] || null,
    domain: domainOf(selector),
    pseudoEl: last.filter((n) => n.type === "pseudo" && (n.value.startsWith("::") || [":before", ":after"].includes(n.value))).map((n) => n.value.replace(/^:+/, "")).join() || "",
  };
};
const mayOverlap = (a, b) => {
  if (a.pseudoEl !== b.pseudoEl) return false;
  if (a.domain.size && b.domain.size && ![...a.domain].some((x) => [...b.domain].some((y) => zonesMeet(x, y)))) return false;
  if (a.tags && b.tags && !a.tags.some((t) => b.tags.includes(t))) return false;
  if (a.id && b.id && a.id !== b.id) return false;
  if (!a.classes.length || !b.classes.length) return true;
  if (a.classes.some((c) => b.classes.includes(c))) return true;
  return a.classes.some((x) => b.classes.some((y) => together.has(`${x}|${y}`)));
};
const SPECIAL = { inset: ["top", "right", "bottom", "left"], font: ["line-height"], "place-items": ["align-items", "justify-items"], "place-content": ["align-content", "justify-content"], gap: ["row-gap", "column-gap"], "grid-area": ["grid-row", "grid-column"], overflow: ["overflow-x", "overflow-y"] };
const related = (p, q) => p === q || q.startsWith(`${p}-`) || p.startsWith(`${q}-`) || (SPECIAL[p] || []).some((x) => q === x || q.startsWith(`${x}-`)) || (SPECIAL[q] || []).some((x) => p === x || p.startsWith(`${x}-`));

// ---------------------------------------------------------------------------------------------
const leaves = []; // { file, target, selector, decls, ctx, ...}
const plan = Object.fromEntries(TARGETS.map((t) => [t, postcss.root()]));
let fontImport = null;

const placeInto = (target, node, ctxChain) => {
  // Re-create the at-rule wrapper chain (e.g. @media) in the target, merging with the last one if identical.
  let parent = plan[target];
  for (const at of ctxChain) {
    const last = parent.last;
    if (last && last.type === "atrule" && last.name === at.name && last.params === at.params) parent = last;
    else { const wrap = postcss.atRule({ name: at.name, params: at.params }); parent.append(wrap); parent = wrap; }
  }
  parent.append(node);
};

let order = 0;
for (const file of SOURCES) {
  const root = postcss.parse(fs.readFileSync(path.join(SRC, file), "utf8"), { from: file });
  const walk = (container, ctxChain) => {
    container.each((node) => {
      if (node.type === "comment") return;
      if (node.type === "atrule" && node.name === "import") { fontImport = node.clone(); return; }
      if (node.type === "atrule" && /keyframes$/.test(node.name)) {
        const target = byPrefix(node.params) || FILE_DEFAULT[file];
        placeInto(target, node.clone(), ctxChain);
        return;
      }
      if (node.type === "atrule" && node.nodes) { walk(node, [...ctxChain, { name: node.name, params: node.params }]); return; }
      if (node.type !== "rule") { placeInto(FILE_DEFAULT[file], node.clone(), ctxChain); return; }
      const decls = node.nodes.filter((d) => d.type === "decl");
      const groups = new Map();
      for (const sel of node.selectors) {
        const target = classify(sel, file, decls);
        if (!groups.has(target)) groups.set(target, []);
        groups.get(target).push(sel);
      }
      for (const [target, sels] of groups) {
        placeInto(target, node.clone({ selectors: sels }), ctxChain);
        for (const sel of sels) leaves.push({ order: order++, file, target, sel, spec: specificity(sel), subj: subject(sel), decls: decls.map((d) => ({ prop: d.prop, imp: Boolean(d.important) })) });
      }
    });
  };
  walk(root, []);
}

// New global order = target order, then original order within a target.
const rank = Object.fromEntries(TARGETS.map((t, i) => [t, i]));
const sorted = [...leaves].sort((a, b) => rank[a.target] - rank[b.target] || a.order - b.order);
sorted.forEach((leaf, i) => { leaf.next = i; });

const risky = [];
for (let i = 0; i < leaves.length; i += 1) {
  for (let j = i + 1; j < leaves.length; j += 1) {
    const a = leaves[i];
    const b = leaves[j];
    if (a.next < b.next || a.spec !== b.spec) continue; // order kept, or specificity decides anyway
    const props = a.decls.flatMap((x) => b.decls.filter((y) => x.imp === y.imp && related(x.prop, y.prop)).map((y) => x.prop === y.prop ? x.prop : `${x.prop}/${y.prop}`));
    if (!props.length || !mayOverlap(a.subj, b.subj)) continue;
    risky.push(`${a.file} → ${a.target}: ${a.sel}\n    now after ${b.file} → ${b.target}: ${b.sel}\n    [${[...new Set(props)].join(", ")}]`);
  }
}

const counts = TARGETS.map((t) => `${t.padEnd(28)} ${String(leaves.filter((l) => l.target === t).length).padStart(4)} selectors`);
console.log(counts.join("\n"));
console.log(`\n${risky.length} reordered pair(s) that could change the result:`);
console.log(risky.join("\n"));

if (process.argv.includes("--write")) {
  const OUT = path.join(SRC, "styles");
  for (const target of TARGETS) {
    const file = path.join(OUT, target);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    let text = plan[target].toString().trim();
    if (target === "base/reset.css" && fontImport) text = `${fontImport.toString()};\n\n${text}`;
    fs.writeFileSync(file, `${text}\n`);
  }
  const imports = TARGETS.map((t) => `import "./${t}";`).join("\n");
  fs.writeFileSync(path.join(OUT, "index.js"), `/* Global stylesheets, in cascade order: later files win ties. */\n${imports}\n`);
  console.log(`\nwrote ${TARGETS.length} files to src/styles/`);
}
