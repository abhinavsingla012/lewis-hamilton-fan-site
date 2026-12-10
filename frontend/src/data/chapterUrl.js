/**
 * Real, shareable URLs for every stop on the spatial route ("/legacy", "/voices", …).
 *
 * The spatial experience still drives navigation; this module only maps route keys to
 * paths, keeps the address bar, title and description in sync, and reads the starting
 * chapter on load. Old "#route-<key>" links keep working.
 */
import { CAREER } from "./career";
import { CIRCUIT_CHAPTERS, SPATIAL_ROUTE } from "./circuitRoute";

const SITE = "Still We Rise — Lewis Hamilton Archive";
const SITE_DESCRIPTION = "Still We Rise — an independent fan archive of Lewis Hamilton's Formula 1 career: every win, pole, car and circuit from 2007 to today.";
const ORIGIN = "https://lewis-hamilton-fan-site.vercel.app";

/** Route keys whose URL reads better under a different name. */
const SLUGS = { top: "", circuit: "silverstone", "world-circuits": "circuits", moment: "silverstone-2024", quotes: "voices", footer: "still-we-rise" };
const KEYS = new Set(SPATIAL_ROUTE.map((route) => route.key));
const BY_SLUG = Object.fromEntries(SPATIAL_ROUTE.map(({ key }) => [SLUGS[key] ?? key, key]));

export const chapterPath = (key) => `/${SLUGS[key] ?? key}`;

/** The route key the current URL points at, or null when it names no chapter. */
export const routeKeyFromLocation = (location = window.location) => {
  const legacyHash = location.hash.startsWith("#route-") ? location.hash.slice(7) : null;
  if (legacyHash && KEYS.has(legacyHash)) return legacyHash;
  const slug = location.pathname.replace(/^\/+|\/+$/g, "").toLowerCase();
  return slug in BY_SLUG ? BY_SLUG[slug] : null;
};

const setMeta = (selector, attribute, value) => document.querySelector(selector)?.setAttribute(attribute, value);

const describe = (key) => {
  const chapter = CIRCUIT_CHAPTERS.find((item) => item.key === key);
  if (!chapter) return { title: SITE, description: SITE_DESCRIPTION };
  const name = chapter.label.charAt(0) + chapter.label.slice(1).toLowerCase();
  return {
    title: `${name} — Still We Rise`,
    description: `${name}: ${chapter.teaser}. Part of Still We Rise, a fan archive of Lewis Hamilton's career ${CAREER.span}.`,
  };
};

/**
 * Point the address bar at a chapter. `push` adds a history entry (use it for deliberate
 * jumps such as the menu); scroll-driven moves replace the current entry.
 */
export const setChapterUrl = (key, { push = false } = {}) => {
  if (!KEYS.has(key)) return;
  const path = chapterPath(key);
  if (window.location.pathname !== path || window.location.hash) {
    window.history[push ? "pushState" : "replaceState"]({ chapter: key }, "", path);
  }
  const { title, description } = describe(key);
  document.title = title;
  setMeta('meta[name="description"]', "content", description);
  setMeta('link[rel="canonical"]', "href", `${ORIGIN}${path}`);
  setMeta('meta[property="og:url"]', "content", `${ORIGIN}${path}`);
};
