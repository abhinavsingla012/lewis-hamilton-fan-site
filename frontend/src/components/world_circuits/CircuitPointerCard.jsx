import { useState } from "react";
import { ChevronUp, Crosshair, Trophy, X } from "lucide-react";
import { CAREER } from "../../data/career";

function VictoryTimeline({ circuit }) {
  const years = Array.from({ length: CAREER.lastSeason - CAREER.firstSeason + 1 }, (_, i) => CAREER.firstSeason + i);
  return <div className="wc-timeline" aria-label="Win history" role="group">
    <div><span>Winning seasons</span><span>{CAREER.span}</span></div>
    <ol>
      {years.map(year => {
        const won = circuit.win_years.includes(year);
        return <li key={year} data-won={won} title={won ? `${year} · Victory` : String(year)} aria-hidden="true" />;
      })}
    </ol>
    <span className="sr-only">{circuit.win_years.join(", ") || "No victories"}</span>
  </div>;
}

export function CircuitPointerCard({ circuit: c, teamTheme, onClose, onLocate, cardRef }) {
  const [expanded, setExpanded] = useState(false);
  const stats = [
    ["wins", c.wins, "Wins"], ["podiums", c.podiums, "Podiums"], ["poles", c.poles, "Poles"],
    ["best-finish", c.best_finish ? `P${c.best_finish}` : "DNF", "Best finish"],
  ];
  return <article ref={cardRef} className="wc-card" data-testid="circuit-pointer-card" aria-label={`${c.name} career records`}
    data-team-edition={teamTheme} data-expanded={expanded} data-spatial-interactive data-lenis-prevent>
    <header className="wc-card-top">
      <img className="wc-flag" src={`/world-circuits/flag-${c.country_code}.svg`} alt="" />
      <span data-testid="selected-circuit-country">{c.country}</span>
      <button className="wc-expand" onClick={() => setExpanded(value => !value)} aria-expanded={expanded}
        aria-label={expanded ? "Collapse record" : "Expand record and win history"}><ChevronUp size={17} /></button>
      <button onClick={onClose} aria-label="Close circuit card" data-testid="close-circuit-card"><X size={16} /></button>
    </header>
    <div className="wc-card-scroll" tabIndex={0} role="region" aria-label="Circuit record details" data-testid="circuit-card-scroll">
      <div className="wc-card-intro">
        <h2 data-testid="selected-circuit-name">{c.name}</h2>
        <p><span data-testid="selected-circuit-locality">{c.locality}</span> · {c.first_raced}–{c.last_raced} · <span data-testid="circuit-race-count">{c.races} {c.races === 1 ? "start" : "starts"}</span></p>
      </div>
      <div className="wc-layout">
        <i aria-hidden="true" />
        <img src={c.image} alt={`${c.name} circuit layout`} data-testid="selected-circuit-image" />
        <span data-testid="circuit-map-label">Layout</span><small data-testid="circuit-layout-note">{c.layout_seasons.slice(-4)}</small>
      </div>
      <div className="wc-record">
        <h3 data-testid="circuit-record-scope">Hamilton’s record</h3>
        <div className="wc-stats">
          {stats.map(([id, value, label]) => <div key={id}>
            <strong data-testid={`circuit-stat-${id}`}>{value}</strong>
            <span data-testid={`circuit-stat-${id}-label`}>{label}</span>
          </div>)}
        </div>
        <VictoryTimeline circuit={c} />
        <div className="wc-highlight"><Trophy size={15} aria-hidden="true" /><p data-testid="circuit-highlight">{c.highlight}</p></div>
      </div>
    </div>
    <button className="wc-center" onClick={onLocate} aria-label="Locate selected circuit on globe" data-testid="locate-circuit-button">
      <Crosshair size={15} /> <span>Center on globe</span>
    </button>
  </article>;
}
