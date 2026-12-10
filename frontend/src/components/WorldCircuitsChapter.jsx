import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { ArrowRight, Crosshair, Globe2, Minus, Pause, Play, Plus, RotateCcw } from "lucide-react";
import { Button } from "./ui/button";
import { CircuitSources } from "./world_circuits/CircuitSources";
import { FlagSliderBar } from "./world_circuits/FlagSliderBar";
import { CircuitPointerCard } from "./world_circuits/CircuitPointerCard";
const MonochromeGlobeCanvas = lazy(() => import("./world_circuits/MonochromeGlobeCanvas").then((m) => ({ default: m.MonochromeGlobeCanvas })));
import { loadAtlasImage } from "./world_circuits/loadAtlasImage";
import "../WorldCircuits.css";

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
  const split = Math.ceil(circuits.length / 2);
  return <section className="world-circuits-section" aria-label="World circuits" data-testid="world-circuits-section" data-active={isActive} data-wc-team={teamTheme}>
    {!data && <div className="wc-loading" role="status" data-testid={error ? "circuits-error" : "circuits-loading"}><Globe2 size={32} /><p>{error ? "The circuit archive couldn't be loaded." : "Mapping an extraordinary career…"}</p>{error && <Button onClick={() => setAttempt(n => n + 1)} data-testid="retry-circuits-button">Try again</Button>}</div>}
    {data && selected && <>
      <FlagSliderBar side="left" circuits={circuits.slice(0, split)} selectedId={selected.id} onSelect={select} offset={0} />
      <div className="wc-stage" data-testid="world-circuits-stage">
        <div className="wc-orbit-decoration" aria-hidden="true" />
        <div className="wc-atlas-label" data-testid="globe-atlas-label"><span>WORLD ATLAS / 44</span><b>TERRAIN + BOUNDARIES</b></div>
        <Suspense fallback={null}><MonochromeGlobeCanvas countries={data.countries} coastlines={data.coastlines} terrain={data.terrain} circuits={circuits} selected={selected} flightKey={flightKey} autoRotate={autoRotate} isActive={isActive} teamTheme={teamTheme} onSelect={select} onManual={manual} cardRef={cardRef} connectorRef={connectorRef} pinRef={pinRef} apiRef={apiRef} /></Suspense>
        <p className="wc-coordinates" data-testid="selected-circuit-coordinates"><span>LOCATED</span>{Math.abs(selected.lat).toFixed(3)}°{selected.lat >= 0 ? "N" : "S"}<i />{Math.abs(selected.lng).toFixed(3)}°{selected.lng >= 0 ? "E" : "W"}</p>
        <div className="wc-pin" ref={pinRef} aria-hidden="true" data-testid="selected-circuit-pointer"><i /><span>{selected.locality}</span></div>
        {showCard && <><svg className="wc-connector" aria-hidden="true"><defs><linearGradient id="wc-selection-leader"><stop offset="0%" stopColor="var(--wc-accent)" /><stop offset="100%" stopColor="var(--wc-soft)" stopOpacity=".35" /></linearGradient></defs><path ref={connectorRef} data-testid="circuit-pointer-connector" /></svg><CircuitPointerCard cardRef={cardRef} circuit={selected} teamTheme={teamTheme} onClose={() => setShowCard(false)} onLocate={locate} /></>}
      </div>
      <FlagSliderBar side="right" circuits={circuits.slice(split)} selectedId={selected.id} onSelect={select} offset={split} />
      <div className="wc-tools" data-spatial-interactive data-testid="globe-controls">
        <Button variant="ghost" size="icon" onClick={() => apiRef.current?.zoom(.88)} aria-label="Zoom in" data-testid="globe-zoom-in"><Plus /></Button>
        <Button variant="ghost" size="icon" onClick={() => apiRef.current?.zoom(1.12)} aria-label="Zoom out" data-testid="globe-zoom-out"><Minus /></Button>
        <span aria-hidden="true" />
        <Button variant="ghost" size="icon" onClick={locate} aria-label="Reset globe view" data-testid="globe-reset"><RotateCcw /></Button>
        <Button variant="ghost" size="icon" onClick={() => setAutoRotate(v => !v)} aria-label={autoRotate ? "Pause globe rotation" : "Auto-rotate globe"} aria-pressed={autoRotate} data-testid="globe-auto-rotate">{autoRotate ? <Pause /> : <Play />}</Button>
        <Button variant="ghost" onClick={locate} className="wc-show-record" data-testid="show-circuit-record"><Crosshair size={13} /> VIEW RECORD</Button>
      </div>
      <p className="wc-controls-hint" data-testid="globe-controls-hint">DRAG TO ROTATE <span>·</span> SCROLL TO ZOOM <span>·</span> SELECT A FLAG</p>
      <div className="wc-footer"><CircuitSources data={data} />
        <button className="wc-next" onClick={() => window.__spatialGo?.("cars")} data-testid="world-circuits-next-chapter">NEXT / THE MACHINES <ArrowRight size={14} /></button>
      </div>
      <p className="sr-only" aria-live="polite" data-testid="circuit-selection-announcement">{selected.name}, {selected.country}. {selected.wins} wins, {selected.podiums} podiums, {selected.poles} pole positions. {selected.best_finish ? `Best finish P${selected.best_finish}.` : "No classified finish yet."}</p>
    </>}
  </section>;
};