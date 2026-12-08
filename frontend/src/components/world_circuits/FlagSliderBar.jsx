import { ChevronDown, ChevronUp } from "lucide-react";
import { useFlagWindow } from "./useFlagWindow";

export const FlagSliderBar = ({ side, circuits, selectedId, onSelect, offset }) => {
  const { root, start, maxStart, direction, shift, handlers } = useFlagWindow(circuits, selectedId);
  const end = Math.min(start + 4, circuits.length);
  return <aside ref={root} className={`wc-slider wc-slider-${side}`} data-testid={`circuit-slider-${side}`} data-window-start={start} data-visible-count={end - start} data-spatial-interactive data-lenis-prevent {...handlers}>
    <div className="wc-slider-heading" data-testid={`circuit-slider-${side}-range`}><span>CIRCUITS</span><b>{String(offset + start + 1).padStart(2, "0")}—{String(offset + end).padStart(2, "0")}</b></div>
    <button className="wc-slider-arrow" onClick={() => shift(-1)} disabled={start === 0} aria-label={`Scroll ${side} circuits up`} data-testid={`${side}-slider-previous`}><ChevronUp size={17} /></button>
    <div className="wc-flag-list" data-testid={`${side}-flag-list`} role="group" aria-label={`${side} circuit flags, four at a time`}>
      <div className="wc-flag-window" style={{ "--slide-direction": direction }}>
        {circuits.map((c, i) => {
          const visible = i >= start && i < end;
          return <button key={c.id} hidden={!visible} tabIndex={visible ? 0 : -1} data-circuit-index={i} className={`wc-flag${c.id === selectedId ? " is-selected" : ""}`} onClick={() => onSelect(c.id)} aria-pressed={c.id === selectedId} aria-label={`${c.country}: ${c.name}`} title={`${c.country} · ${c.name}`} data-testid={`circuit-flag-${c.id}`}>
            <img src={`/world-circuits/flag-${c.country_code}.svg`} alt={`${c.country} flag`} draggable="false" data-testid={`flag-image-${c.id}`} />
            <span className="wc-flag-copy"><b data-testid={`flag-name-${c.id}`}>{c.name}</b><small data-testid={`flag-locality-${c.id}`}>{c.locality}</small></span>
            <i aria-hidden="true" />
          </button>;
        })}
      </div>
    </div>
    <button className="wc-slider-arrow" onClick={() => shift(1)} disabled={start === maxStart} aria-label={`Scroll ${side} circuits down`} data-testid={`${side}-slider-next`}><ChevronDown size={17} /></button>
    <span className="wc-slider-foot" data-testid={`${side}-slider-hint`}>{circuits.length} CIRCUITS · SLIDE TO EXPLORE</span>
  </aside>;
};