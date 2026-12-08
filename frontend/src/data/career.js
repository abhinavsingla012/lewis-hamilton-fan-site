/**
 * Single source of truth for every career number on the site.
 *
 * `archive.json` is generated from Jolpica F1 results by
 * `backend/scripts/build_archive_snapshot.py` — rerun it after each season instead of
 * editing numbers in components.
 */
import ARCHIVE from "./archive.json";
import { CIRCUIT_CHAPTERS } from "./circuitRoute";

export { ARCHIVE };

const { stats, seasons, tracks, victories } = ARCHIVE;

export const CAREER = {
  ...stats,
  firstSeason: ARCHIVE.first_season,
  lastSeason: ARCHIVE.cutoff_season,
  seasonCount: seasons.length,
  teams: [...new Set(seasons.map((season) => season.team))],
  latestWin: victories[0],
  /** "2007—2026" */
  span: `${ARCHIVE.first_season}—${ARCHIVE.cutoff_season}`,
};

/** Wins, poles, podiums and seasons for one team era (e.g. "McLaren"). */
export const eraStats = (team) => {
  const rows = seasons.filter((season) => season.team.toLowerCase() === team.toLowerCase());
  return {
    wins: rows.reduce((sum, row) => sum + row.wins, 0),
    poles: rows.reduce((sum, row) => sum + row.poles, 0),
    podiums: rows.reduce((sum, row) => sum + row.podiums, 0),
    titles: rows.filter((row) => row.champion).length,
    from: rows[0]?.year,
    to: rows.at(-1)?.year,
  };
};

/** Career record at one circuit, by Jolpica circuit name. */
export const circuitStats = (name) => tracks.find((track) => track.circuit === name) || { wins: 0, podiums: 0, poles: 0 };

/** Chapter number ("01".."11") from route order, so labels never drift when chapters move. */
export const chapterNumber = (key) => String(CIRCUIT_CHAPTERS.findIndex((chapter) => chapter.key === key) + 1).padStart(2, "0");

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
  "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = { 20: "twenty", 30: "thirty", 40: "forty" };
/** 31 → "Thirty-one" (sentence case), for numbers that open a sentence. */
export const spellNumber = (value) => {
  const text = value < 20 ? WORDS[value] : `${TENS[Math.floor(value / 10) * 10]}${value % 10 ? `-${WORDS[value % 10]}` : ""}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
};
