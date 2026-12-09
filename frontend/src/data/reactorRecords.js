import { CAREER } from "./career";

/* Totals come from the generated archive; laps led and front rows are curated (not in Jolpica results). */
export const reactorRecords = [
  { id: "titles", value: "7", dial: "TITLES", title: "WORLD CHAMPIONSHIPS", status: "JOINT ALL-TIME RECORD", detail: "2008 · 2014 · 2015 · 2017 · 2018 · 2019 · 2020", code: "CROWN-07" },
  { id: "wins", value: String(CAREER.wins), dial: "WINS", title: "CAREER GRAND PRIX WINS", status: "MOST IN FORMULA 1 HISTORY", detail: "Record held since the 2020 Portuguese Grand Prix", code: `WIN-${String(CAREER.wins).padStart(3, "0")}` },
  { id: "poles", value: String(CAREER.poles), dial: "POLES", title: "CAREER POLE POSITIONS", status: "MOST IN FORMULA 1 HISTORY", detail: "Record held since the 2017 Italian Grand Prix", code: `POLE-${String(CAREER.poles).padStart(3, "0")}` },
  { id: "podiums", value: String(CAREER.podiums), dial: "PODIUMS", title: "CAREER PODIUM FINISHES", status: "MOST IN FORMULA 1 HISTORY", detail: "Record held since the 2020 Spanish Grand Prix", code: `POD-${String(CAREER.podiums).padStart(3, "0")}` },
  { id: "points", value: String(CAREER.points), dial: "POINTS", title: "CAREER POINTS", status: "MOST IN FORMULA 1 HISTORY", detail: "The highest points total ever accumulated", code: `PTS-${Math.floor(CAREER.points)}` },
  { id: "silverstone", value: "9", dial: "HOME", title: "WINS AT SILVERSTONE", status: "MOST WINS AT ONE CIRCUIT", detail: "2008 · 2014–2017 · 2019–2021 · 2024", code: "SIL-009" },
  { id: "circuits", value: String(CAREER.win_circuits), dial: "CIRCUITS", title: "DIFFERENT WINNING CIRCUITS", status: "MOST IN FORMULA 1 HISTORY", detail: "Record held since the 2016 Brazilian Grand Prix", code: `CIR-${String(CAREER.win_circuits).padStart(3, "0")}` },
  { id: "pole-wins", value: String(CAREER.wins_from_pole), dial: "P→W", title: "WINS FROM POLE POSITION", status: "MOST IN FORMULA 1 HISTORY", detail: "Record held since the 2017 United States Grand Prix", code: `P2W-${String(CAREER.wins_from_pole).padStart(3, "0")}` },
  { id: "laps-led", value: "5521", dial: "LED", title: "LAPS LED", status: "MOST IN FORMULA 1 HISTORY", detail: "Record held since the 2021 Bahrain Grand Prix", code: "LED-5521" },
  { id: "front-rows", value: "177", dial: "FRONT", title: "FRONT-ROW STARTS", status: "MOST IN FORMULA 1 HISTORY", detail: "Record held since the 2017 United States Grand Prix", code: "ROW-177" },
  { id: "winning-span", value: "19Y4D", dial: "SPAN", title: "FIRST-TO-LATEST WINNING SPAN", status: "19 YEARS · 4 DAYS", detail: "Canada 2007 → Barcelona-Catalunya 2026", code: "SPAN-19" },
  { id: "age-decades", value: "20/30/40", dial: "AGES", title: "WINNING AGES", status: "FIRST DRIVER ACROSS THREE AGE DECADES", detail: "A Formula 1 winner in his 20s, 30s and 40s", code: "AGE-3X" },
];