import { ARCHIVE, CAREER, circuitStats } from "./career";

/* Every number here is derived from the generated archive (see career.js). */
const pad = (value) => String(value).padStart(3, "0");
const home = circuitStats("Silverstone Circuit");
const homeYears = ARCHIVE.victories.filter((win) => win.circuit === "Silverstone Circuit").map((win) => win.year).sort((a, b) => a - b);
/** 2014, 2015, 2016, 2017 -> "2014–2017" */
const yearRuns = (years) => years.reduce((runs, year) => {
  const last = runs.at(-1);
  if (last && year === last[1] + 1) last[1] = year; else runs.push([year, year]);
  return runs;
}, []).map(([from, to]) => (from === to ? String(from) : `${from}–${to}`)).join(" · ");

const firstWin = ARCHIVE.victories.at(-1);
const latestWin = ARCHIVE.victories[0];
const winningSpan = (() => {
  const from = new Date(`${firstWin.date}T00:00:00Z`);
  const to = new Date(`${latestWin.date}T00:00:00Z`);
  let years = to.getUTCFullYear() - from.getUTCFullYear();
  const anniversary = new Date(from); anniversary.setUTCFullYear(from.getUTCFullYear() + years);
  if (anniversary > to) { years -= 1; anniversary.setUTCFullYear(from.getUTCFullYear() + years); }
  return { years, days: Math.round((to - anniversary) / 86400000) };
})();

export const reactorRecords = [
  { id: "titles", value: "7", dial: "TITLES", title: "WORLD CHAMPIONSHIPS", status: "JOINT ALL-TIME RECORD", detail: "2008 · 2014 · 2015 · 2017 · 2018 · 2019 · 2020", code: "CROWN-07" },
  { id: "wins", value: String(CAREER.wins), dial: "WINS", title: "CAREER GRAND PRIX WINS", status: "MOST IN FORMULA 1 HISTORY", detail: "Record held since the 2020 Portuguese Grand Prix", code: `WIN-${pad(CAREER.wins)}` },
  { id: "poles", value: String(CAREER.poles), dial: "POLES", title: "CAREER POLE POSITIONS", status: "MOST IN FORMULA 1 HISTORY", detail: "Record held since the 2017 Italian Grand Prix", code: `POLE-${pad(CAREER.poles)}` },
  { id: "podiums", value: String(CAREER.podiums), dial: "PODIUMS", title: "CAREER PODIUM FINISHES", status: "MOST IN FORMULA 1 HISTORY", detail: "Record held since the 2020 Spanish Grand Prix", code: `POD-${pad(CAREER.podiums)}` },
  { id: "points", value: String(CAREER.points), dial: "POINTS", title: "CAREER POINTS", status: "MOST IN FORMULA 1 HISTORY", detail: "The highest points total ever accumulated", code: `PTS-${Math.floor(CAREER.points)}` },
  { id: "silverstone", value: String(home.wins), dial: "HOME", title: "WINS AT SILVERSTONE", status: "MOST WINS AT ONE CIRCUIT", detail: yearRuns(homeYears), code: `SIL-${pad(home.wins)}` },
  { id: "circuits", value: String(CAREER.win_circuits), dial: "CIRCUITS", title: "DIFFERENT WINNING CIRCUITS", status: "MOST IN FORMULA 1 HISTORY", detail: "Record held since the 2016 Brazilian Grand Prix", code: `CIR-${pad(CAREER.win_circuits)}` },
  { id: "pole-wins", value: String(CAREER.wins_from_pole), dial: "P→W", title: "WINS FROM POLE POSITION", status: "MOST IN FORMULA 1 HISTORY", detail: "Record held since the 2017 United States Grand Prix", code: `P2W-${pad(CAREER.wins_from_pole)}` },
  { id: "fastest-laps", value: String(CAREER.fastest_laps), dial: "FAST", title: "FASTEST RACE LAPS", status: "SECOND ONLY TO MICHAEL SCHUMACHER", detail: "Fastest lap of the Grand Prix, sprints excluded", code: `FL-${pad(CAREER.fastest_laps)}` },
  { id: "front-rows", value: String(CAREER.front_row_starts), dial: "FRONT", title: "FRONT-ROW STARTS", status: "MOST IN FORMULA 1 HISTORY", detail: "Started the Grand Prix from P1 or P2 on the grid", code: `ROW-${pad(CAREER.front_row_starts)}` },
  { id: "winning-span", value: `${winningSpan.years}Y${winningSpan.days}D`, dial: "SPAN", title: "FIRST-TO-LATEST WINNING SPAN", status: `${winningSpan.years} YEARS · ${winningSpan.days} DAYS`, detail: `${firstWin.race} GP ${firstWin.year} → ${latestWin.race} GP ${latestWin.year}`, code: `SPAN-${winningSpan.years}` },
  { id: "age-decades", value: "20/30/40", dial: "AGES", title: "WINNING AGES", status: "FIRST DRIVER ACROSS THREE AGE DECADES", detail: "A Formula 1 winner in his 20s, 30s and 40s", code: "AGE-3X" },
];