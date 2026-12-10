import { ArrowUpRight, Crosshair, MapPin, Trophy, X } from "lucide-react";
import { Button } from "../ui/button";
import { WORLD_CIRCUIT_TEAMS } from "./worldCircuitThemes";
import { CAREER } from "../../data/career";
import "../../WorldCircuitCard.css";

export const CircuitPointerCard = ({ circuit: c, teamTheme, onClose, onLocate, cardRef }) => {
  const team = WORLD_CIRCUIT_TEAMS[teamTheme];
  return <article ref={cardRef} className="wc-card" data-testid="circuit-pointer-card" aria-label={`${c.name} career records`} data-team-edition={teamTheme} data-spatial-interactive data-lenis-prevent>
    <svg className="wc-map-color-filter" width="0" height="0" aria-hidden="true"><filter id="wc-circuit-livery" colorInterpolationFilters="sRGB"><feFlood floodColor="var(--wc-soft)" result="livery" /><feComposite in="livery" in2="SourceAlpha" operator="in" /></filter></svg>
    <div className="wc-card-top">
      <span className="wc-card-country" data-testid="selected-circuit-country"><img src={`/world-circuits/flag-${c.country_code}.svg`} alt="" />{c.country}</span>
      <Button variant="ghost" size="icon" aria-label="Close circuit card" onClick={onClose} data-testid="close-circuit-card"><X size={15} /></Button>
    </div>
    <div className="wc-card-scroll" tabIndex={0} role="region" aria-label="Circuit record details" data-testid="circuit-card-scroll" data-spatial-interactive data-lenis-prevent>
    <div className="wc-card-intro">
      <p className="wc-locality" data-testid="selected-circuit-locality"><MapPin size={11} />{c.locality}<span>{c.first_raced}—{c.last_raced}</span></p>
      <h2 data-testid="selected-circuit-name">{c.name}</h2>
    </div>
    <div className="wc-circuit-image">
      <span data-testid="circuit-map-label">THE RACING LINE</span>
      <img key={c.id} src={c.image} alt={`${c.name} circuit layout`} data-testid="selected-circuit-image" />
      <small data-testid="circuit-layout-note">MOST RECENT RACED LAYOUT</small>
      <i className="wc-map-cross wc-map-cross-one" aria-hidden="true" /><i className="wc-map-cross wc-map-cross-two" aria-hidden="true" />
    </div>
    <div className="wc-card-body">
      <div className="wc-record-scope"><span data-testid="circuit-record-scope">CAREER RECORD</span><span data-testid="circuit-record-cutoff">THROUGH {CAREER.lastSeason}</span></div>
      <div className="wc-stat-grid">{[["wins", c.wins, "WINS"], ["podiums", c.podiums, "PODIUMS"], ["poles", c.poles, "POLES"], ["best-finish", c.best_finish ? `P${c.best_finish}` : "DNF", "BEST FINISH"]].map(([id, value, label]) => <div key={id} className={id === "wins" ? "wc-stat-primary" : ""}><strong data-testid={`circuit-stat-${id}`}>{value}</strong><span data-testid={`circuit-stat-${id}-label`}>{label}</span></div>)}</div>
      <div className="wc-highlight"><span data-testid="circuit-highlight-label"><Trophy size={11} />THE HAMILTON CHAPTER</span><p data-testid="circuit-highlight">{c.highlight}</p></div>
    </div>
    </div>
    <div className="wc-card-bottom"><span data-testid="circuit-race-count">{c.races}<small>GP APPEARANCES</small></span><Button variant="outline" onClick={onLocate} aria-label="Locate selected circuit on globe" data-testid="locate-circuit-button"><Crosshair size={12} />CENTER GLOBE<ArrowUpRight size={12} /></Button></div>
    <div className="wc-card-edition" data-testid="circuit-card-team-edition"><span><i aria-hidden="true" />{team.name.toUpperCase()} EDITION</span><b>LH / 44</b></div>
  </article>;
};