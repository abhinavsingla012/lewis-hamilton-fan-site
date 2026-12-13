import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Trophy } from "lucide-react";
import { careerCars } from "../data/careerCars";
import { CarSelector } from "./CarSelector";

const CarStudio = lazy(() => import("./cars/CarStudio"));
const twoDigits = (number) => String(number).padStart(2, "0");

export const CareerCars = ({ seasons = [], isActive }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [technical, setTechnical] = useState(false);
  const [available, setAvailable] = useState(() => !!window.WebGL2RenderingContext);
  const [photo, setPhoto] = useState(false);
  const onFailure = useCallback(() => setAvailable(false), []);
  const showModel = isActive && available && !photo;
  const touch = useRef(null);
  const cars = useMemo(() => careerCars.map(car => ({
    ...car, ...seasons.find(season => season.year === car.year),
  })), [seasons]);
  const active = cars[activeIndex];
  const [model, ...variant] = active.model.split(" ");
  const winRate = active.races ? Math.round(active.wins / active.races * 100) : 0;
  const stats = [
    ["wins", "Wins", active.wins],
    ["podiums", "Podiums", active.podiums],
    ["poles", "Poles", active.poles],
    ["win-rate", "Win rate", `${winRate}%`],
    ["championship-position", "Standing", `P${active.position}`],
  ];

  const step = (delta) => setActiveIndex(index =>
    Math.max(0, Math.min(careerCars.length - 1, index + delta))
  );

  useEffect(() => {
    if (!isActive) return;
    const handleKey = (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.target.closest?.("input, textarea, select, [contenteditable], .menu-panel, [role=dialog]")) return;
      event.preventDefault();
      step(event.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isActive]);

  const swipe = (event) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    if (Math.abs(dx) > Math.max(45, Math.abs(end.clientY - start.clientY) * 1.5)) {
      step(dx < 0 ? 1 : -1);
    }
  };

  return <section className="cars-section" style={{ "--livery": active.teamColor }}
    aria-label="Career-defining cars" data-testid="career-cars-section">
    <div className="cars-display" data-chapter-scroll="true">
      <header className="cars-heading">
        <div aria-live="polite" aria-atomic="true">
          <p data-testid="cars-active-era">{active.team} <span>/</span> {active.year} <span>/</span> <span className="cars-count" data-testid="cars-active-counter">{twoDigits(activeIndex + 1)} of {twoDigits(cars.length)}</span></p>
          <h2 data-testid="cars-active-model">{model}{variant.length > 0 && <small> {variant.join(" ")}</small>}</h2>
        </div>
        <div className="cars-pager">
          <button type="button" onClick={() => step(-1)} disabled={!activeIndex} aria-label="Previous car" data-testid="cars-previous-button"><ChevronLeft /></button>
          <button type="button" onClick={() => step(1)} disabled={activeIndex === cars.length - 1} aria-label="Next car" data-testid="cars-next-button"><ChevronRight /></button>
        </div>
      </header>

      <figure className="cars-photo" onTouchStart={event => {
        touch.current = !showModel && event.touches.length === 1 ? event.touches[0] : null;
      }} onTouchEnd={swipe} onTouchCancel={() => { touch.current = null; }}>
        {showModel ? <Suspense fallback={<div className="car-studio">Loading model…</div>}>
          <CarStudio car={active} onFailure={onFailure} />
        </Suspense> : <img key={active.id} src={active.image} alt={`Hamilton driving the ${active.year} ${active.team} ${active.model}`}
          style={{ objectPosition: active.imagePosition }} draggable="false" data-testid="cars-active-image" />}
        <figcaption>
          {showModel ? <span className="car-hint">DRAG TO ROTATE</span> : <a href={active.source} target="_blank" rel="noreferrer" data-testid="cars-active-photo-credit">
            {active.credit} · {active.license} <ArrowUpRight size={13} aria-hidden="true" />
          </a>}
          {available && <button type="button" className="car-view" onClick={() => setPhoto(value => !value)}>
            {photo ? "3D model" : "Race photo"}
          </button>}
        </figcaption>
      </figure>

      <aside className="cars-results">
        <h3>Season results <span>{active.races} races</span></h3>
        <dl data-testid="cars-active-data">
          {stats.map(([id, label, value]) => <div key={id} data-testid={`cars-active-${id}`}>
            <dt>{label}</dt><dd>{value}
              {typeof value === "number" && <meter min="0" max={active.races} value={value} aria-label={`${label} out of ${active.races} races`} />}
            </dd>
          </div>)}
        </dl>
        <span data-testid="cars-active-outcome">{active.position === 1 && <Trophy size={14} aria-hidden="true" />}{active.outcome}</span>
      </aside>
      <div className="cars-details">
        <div className="cars-modes" role="group" aria-label="Car details">
          <button type="button" aria-pressed={!technical} onClick={() => setTechnical(false)}>Season</button>
          <button type="button" aria-pressed={technical} onClick={() => setTechnical(true)}>Engineering</button>
        </div>
        <div className="cars-copy">
          {technical ? <>
            <h3 data-testid="cars-active-power-unit">{active.powerUnit}</h3>
            <p data-testid="cars-active-engineering">{active.engineering}</p>
          </> : <>
            <h3 data-testid="cars-active-chapter">{active.chapter}</h3>
            <p data-testid="cars-active-significance">{active.significance}</p>
            <span data-testid="cars-active-moment">{active.moment}</span>
          </>}
        </div>
      </div>
    </div>
    <CarSelector cars={cars} activeIndex={activeIndex} onChange={setActiveIndex} />
  </section>;
};
