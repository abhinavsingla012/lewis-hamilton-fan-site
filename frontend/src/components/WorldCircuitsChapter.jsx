import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { ArrowRight, Crosshair, Globe2, Minus, Pause, Play, Plus, RotateCcw } from "lucide-react";
import { Button } from "./ui/button";
import { CircuitSources } from "./world_circuits/CircuitSources";
import { CircuitIndex } from "./world_circuits/CircuitIndex";
import { WORLD_CIRCUIT_TEAMS } from "./world_circuits/worldCircuitThemes";
import { CircuitPointerCard } from "./world_circuits/CircuitPointerCard";
const MonochromeGlobeCanvas = lazy(() => import("./world_circuits/MonochromeGlobeCanvas").then((m) => ({ default: m.MonochromeGlobeCanvas })));
import { loadAtlasImage } from "./world_circuits/loadAtlasImage";

let cachedData = null;
const initialSelection = () => { try { return sessionStorage.getItem("hamilton-circuit") || "silverstone"; } catch { return "silverstone"; } };

export const WorldCircuitsChapter = ({ isActive, teamTheme }) => {
  const [data, setData] = useState(cachedData);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState(initialSelection);
  const [flightKey, setFlightKey] = useState(0);
  const [showCard, setShowCard] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const cardRef = useRef(null), connectorRef = useRef(null), pinRef = useRef(null), apiRef = useRef(null);
  useEffect(() => {
    if (cachedData) { setData(cachedData); return undefined; }
    const controller = new AbortController();
    setError(false);
    Promise.all([axios.get("/world-circuits/hamilton-circuits.json", { signal: controller.signal }), axios.get("/world-circuits/countries-50m.geojson", { signal: controller.signal }), axios.get("/world-circuits/coastlines-50m.geojson", { signal: controller.signal }), loadAtlasImage()])
      .then(([records, borders, coastlines, terrain]) => { if (controller.signal.aborted) return; cachedData = { ...records.data, countries: borders.data, coastlines: coastlines.data, terrain }; setData(cachedData); })
      .catch(e => { if (!axios.isCancel(e)) setError(true); });
    return () => controller.abort();
  }, [attempt]);
  const select = useCallback(id => {
    setSelectedId(id); setFlightKey(n => n + 1); setShowCard(true); setAutoRotate(false);
    try { sessionStorage.setItem("hamilton-circuit", id); } catch { /* Private storage may be unavailable. */ }
  }, []);
  const manual = useCallback(() => setAutoRotate(false), []);
  const circuits = data?.circuits || [];
  const selected = circuits.find(c => c.id === selectedId) || circuits.find(c => c.id === "silverstone");
  const locate = () => { setFlightKey(n => n + 1); setShowCard(true); setAutoRotate(false); };
  const theme = WORLD_CIRCUIT_TEAMS[teamTheme] || WORLD_CIRCUIT_TEAMS.ferrari;
  return <section className="world-circuits-section" aria-label="World circuits" data-testid="world-circuits-section" data-active={isActive} data-wc-team={teamTheme} data-record={showCard}
    style={{ "--wc-soft": theme.soft, "--wc-foil": theme.secondary, "--wc-sea": theme.ocean, "--wc-rock": theme.lowland }}>
    {!data && <div className="wc-loading" role="status" data-testid={error ? "circuits-error" : "circuits-loading"}><Globe2 size={32} /><p>{error ? "The circuit archive couldn't be loaded." : "Mapping an extraordinary career…"}</p>{error && <Button onClick={() => setAttempt(n => n + 1)} data-testid="retry-circuits-button">Try again</Button>}</div>}
    {data && selected && <>
      <CircuitIndex circuits={circuits} selectedId={selected.id} onSelect={select} />
      <div className="wc-stage" data-testid="world-circuits-stage">
        <div className="wc-orbit-decoration" aria-hidden="true" />
        <div className="wc-atlas-label" data-testid="globe-atlas-label"><Globe2 size={13} /> World atlas <i /> LH44</div>
        <Suspense fallback={null}><MonochromeGlobeCanvas countries={data.countries} coastlines={data.coastlines} terrain={data.terrain} circuits={circuits} selected={selected} flightKey={flightKey} autoRotate={autoRotate} isActive={isActive} teamTheme={teamTheme} onSelect={select} onManual={manual} cardRef={cardRef} connectorRef={connectorRef} pinRef={pinRef} apiRef={apiRef} /></Suspense>
        <p className="wc-coordinates" data-testid="selected-circuit-coordinates"><Crosshair size={13} />{Math.abs(selected.lat).toFixed(3)}°{selected.lat >= 0 ? "N" : "S"}<i />{Math.abs(selected.lng).toFixed(3)}°{selected.lng >= 0 ? "E" : "W"}</p>
        <div className="wc-pin" ref={pinRef} aria-hidden="true" data-testid="selected-circuit-pointer"><i /><span>{selected.locality}</span></div>
        {showCard && <>
          <svg className="wc-connector" aria-hidden="true">
            <defs>
              <marker id="wc-terminal" viewBox="0 0 8 8" markerWidth="8" markerHeight="8" refX="4" refY="4">
                <circle cx="4" cy="4" r="3" fill="var(--wc-foil)" />
              </marker>
            </defs>
            <path ref={connectorRef} data-testid="circuit-pointer-connector" markerEnd="url(#wc-terminal)" />
          </svg>
          <CircuitPointerCard key={selected.id} cardRef={cardRef} circuit={selected} teamTheme={teamTheme} onClose={() => setShowCard(false)} onLocate={locate} />
        </>}
        <div className="wc-dock">
          <div className="wc-tools" data-spatial-interactive data-testid="globe-controls">
            <Button variant="ghost" size="icon" onClick={() => apiRef.current?.zoom(.88)} aria-label="Zoom in" data-testid="globe-zoom-in"><Plus /></Button>
            <Button variant="ghost" size="icon" onClick={() => apiRef.current?.zoom(1.12)} aria-label="Zoom out" data-testid="globe-zoom-out"><Minus /></Button>
            <span aria-hidden="true" />
            <Button variant="ghost" size="icon" onClick={locate} aria-label="Reset globe view" data-testid="globe-reset"><RotateCcw /></Button>
            <Button variant="ghost" size="icon" onClick={() => setAutoRotate(v => !v)} aria-label={autoRotate ? "Pause globe rotation" : "Auto-rotate globe"} aria-pressed={autoRotate} data-testid="globe-auto-rotate">{autoRotate ? <Pause /> : <Play />}</Button>
            {!showCard && <Button variant="ghost" onClick={locate} className="wc-show-record" data-testid="show-circuit-record"><Crosshair size={13} /> View record</Button>}
          </div>
          <p className="wc-controls-hint" data-testid="globe-controls-hint">Drag to rotate <span>·</span> Scroll to zoom</p>
        </div>
      </div>
      <div className="wc-footer"><CircuitSources data={data} />
        <button className="wc-next" onClick={() => window.__spatialGo?.("cars")} data-testid="world-circuits-next-chapter">NEXT / THE MACHINES <ArrowRight size={14} /></button>
      </div>
      <p className="sr-only" aria-live="polite" data-testid="circuit-selection-announcement">{selected.name}, {selected.country}. {selected.wins} wins, {selected.podiums} podiums, {selected.poles} pole positions. {selected.best_finish ? `Best finish P${selected.best_finish}.` : "No classified finish yet."}</p>
    </>}
  </section>;
};