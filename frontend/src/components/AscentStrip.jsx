import { useState } from "react";
import { TITLES } from "../data/titles";

export const AscentStrip = ({ seasons = TITLES, focusYear, hoverYear, onPickTitle }) => {
  const [peek, setPeek] = useState(null);
  const max = Math.max(1,...seasons.map(s => s.wins));
  const preview = seasons.find(s => s.year === (hoverYear || peek));
  return <div className="lv-ascent" data-testid="vault-ascent-strip">
    <div className="lv-caption">
      <span>WINS BY SEASON</span>
      {preview ? <strong>{preview.year} / {preview.wins} {preview.wins === 1 ? "WIN" : "WINS"}</strong> :
        <span>◆ WORLD TITLE</span>}
    </div>
    <div className="lv-years" onPointerLeave={() => setPeek(null)}>
      {seasons.map(({year,wins}) => {
        const champion = TITLES.some(item => item.year === year);
        return <button key={year} type="button" className="lv-season"
          data-title={champion} data-preview={preview?.year === year}
          aria-current={year === focusYear ? "step" : undefined}
          onPointerEnter={() => setPeek(year)} onFocus={() => setPeek(year)} onBlur={() => setPeek(null)}
          onClick={() => champion ? onPickTitle(year) : setPeek(year)}
          aria-label={`${year}, ${wins} wins${champion ? ", world champion" : ""}`}
          data-testid={champion ? `vault-year-${year}` : `ascent-season-${year}`}>
          <i style={{ height: `${Math.max(2, wins / max * 26)}px` }} />
          <span>{String(year).slice(-2)}</span>
        </button>;
      })}
    </div>
  </div>;
};
