import { useMemo, useState } from "react";
import { motion } from "framer-motion";

/**
 * Season-by-season wins strip inside the vault: every season is a column, the seven title
 * seasons are the peaks (click to focus that trophy), a cumulative line climbs to the career win total.
 */
export const AscentStrip = ({ seasons, focusYear, onPickTitle }) => {
  const rows = useMemo(() => (seasons || []).map((season) => ({
    year: season.year,
    wins: season.wins ?? 0,
    team: season.team || "",
    position: season.position ?? 0,
    champion: season.champion || season.position === 1,
  })), [seasons]);
  const [peek, setPeek] = useState(null);

  const maxWins = Math.max(1, ...rows.map((row) => row.wins));
  const total = rows.reduce((sum, row) => sum + row.wins, 0);
  const line = useMemo(() => {
    let running = 0;
    return rows.map((row, index) => {
      running += row.wins;
      return `${(((index + 0.5) / rows.length) * 100).toFixed(2)},${(100 - (running / Math.max(1, total)) * 100).toFixed(2)}`;
    }).join(" ");
  }, [rows, total]);

  const peeked = rows.find((row) => row.year === peek);
  const peekIndex = peeked ? rows.indexOf(peeked) : -1;

  return <div className="lv-ascent" data-testid="vault-ascent-strip" onPointerLeave={() => setPeek(null)}>
    <svg className="lv-ascent-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <motion.polyline points={line} fill="none" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: 0.5, duration: 1.6, ease: "easeInOut" }} />
    </svg>
    <div className="lv-ascent-cols" role="list">
      {rows.map((row, index) => {
        const height = row.wins ? Math.max(9, (row.wins / maxWins) * 100) : 4;
        const active = row.year === focusYear;
        return <button
          key={row.year}
          type="button"
          role="listitem"
          className={`lv-season ${row.champion ? "is-title" : ""} ${active ? "is-active" : ""} ${peek === row.year ? "is-peek" : ""}`}
          style={{ "--h": `${height}%` }}
          onClick={() => (row.champion ? onPickTitle(row.year) : setPeek(row.year))}
          onPointerEnter={() => setPeek(row.year)}
          onFocus={() => setPeek(row.year)}
          aria-label={`${row.year} · ${row.team} · ${row.wins} wins · P${row.position}${row.champion ? " · World Champion" : ""}`}
          data-testid={row.champion ? `vault-year-${row.year}` : `ascent-season-${row.year}`}
        >
          <motion.i className="lv-season-bar" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: 0.2 + index * 0.045, duration: 0.7, ease: [0.22, 1, 0.36, 1] }} aria-hidden="true" />
          {row.champion && <b className="lv-season-crown" aria-hidden="true" />}
          <span className="lv-season-year"><em>{row.year}</em><small>'{String(row.year).slice(2)}</small></span>
        </button>;
      })}
    </div>
    {peeked && <div className="lv-ascent-chip" style={{ left: `clamp(84px, ${(((peekIndex + 0.5) / rows.length) * 100).toFixed(2)}%, calc(100% - 84px))` }} data-testid="ascent-season-chip">
      <strong>{peeked.year}</strong>{peeked.team.toUpperCase()} · {peeked.wins} {peeked.wins === 1 ? "WIN" : "WINS"} · P{peeked.position}{peeked.champion ? " · CHAMPION" : ""}
    </div>}
    <div className="lv-ascent-total" data-testid="ascent-total-wins"><strong>{total}</strong><span>WINS · {rows[0]?.year}—{rows.at(-1)?.year}</span></div>
  </div>;
};
