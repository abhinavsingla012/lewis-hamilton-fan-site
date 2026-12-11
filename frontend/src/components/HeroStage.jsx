import { useCallback, useEffect, useRef, useState } from "react";
import { useMotionValue, useSpring } from "framer-motion";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, ScanFace, Star } from "lucide-react";
import { HeroRelief } from "./HeroRelief";
import { HeroTitle, NightCircuit } from "./HeroArtwork";
import { CAREER, eraStats } from "../data/career";
import { setChapterUrl } from "../data/chapterUrl";
import { ERA_CONTENT, LAYOUTS } from "../data/driverStories";

const THEME_ORDER = ["mclaren", "mercedes", "ferrari"];
const STATS = [
  [CAREER.wins, "Grand Prix wins", "hero-wins-stat"],
  [CAREER.titles, "World titles", "hero-titles-stat"],
  [CAREER.poles, "Pole positions", "hero-poles-stat"],
];

const explore = () => {
  setChapterUrl("circuit", { push: true });
  window.__spatialGo?.("circuit");
};

function StepButtons({ label, onStep }) {
  return <div className="hero-steps">
    <button type="button" aria-label={`Previous ${label}`} onClick={() => onStep(-1)}><ChevronLeft /></button>
    <button type="button" aria-label={`Next ${label}`} onClick={() => onStep(1)}><ChevronRight /></button>
  </div>;
}

function CareerStrip({ team, switchTeam }) {
  const { from, to } = eraStats(team);
  return <div className="hero-strip">
    <div className="hero-stats" data-testid="hero-statistics" role="group" aria-label={`Career totals ${CAREER.span}`}>
      {STATS.map(([value, label, id]) => (
        <div key={id}><strong data-testid={id}>{value}</strong><small>{label}</small></div>
      ))}
    </div>
    <div className="hero-era">
      <div aria-live="polite" aria-atomic="true" data-testid="hero-era-tag">
        <small>{from} — {to}</small>
        <strong>{LAYOUTS[team].name}</strong>
      </div>
      <StepButtons label="team era" onStep={switchTeam} />
    </div>
  </div>;
}

function DriverStory({ team, index, setIndex, onBack, backRef }) {
  const { spots } = LAYOUTS[team];
  const { id } = spots[index];
  const story = ERA_CONTENT[team][id];
  return <div className="hero-story">
    <button className="hero-back" type="button" ref={backRef} onClick={onBack}>
      <ArrowLeft size={17} /> Back to hero
    </button>
    <div className="hero-story-copy" aria-live="polite" aria-atomic="true" data-testid={`hero-hotspot-card-${id}`}>
      <small>{story.tag}</small>
      <h1>{story.title}</h1>
      <p>{story.copy}</p>
    </div>
    <div className="hero-story-nav">
      <StepButtons label="driver story" onStep={(step) => setIndex((index + step + spots.length) % spots.length)} />
      <span>{index + 1} / {spots.length}</span>
    </div>
  </div>;
}

export function HeroStage({ teamTheme = "ferrari", setTeamTheme, revealed = true, active = true }) {
  const layout = LAYOUTS[teamTheme];
  const [storyIndex, setStoryIndex] = useState(null);
  const reading = storyIndex !== null;
  const toggle = useRef(null);
  const touchStart = useRef(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const lightX = useSpring(pointerX, { stiffness: 90, damping: 20 });
  const lightY = useSpring(pointerY, { stiffness: 90, damping: 20 });

  const switchTeam = useCallback((step) => {
    const next = (THEME_ORDER.indexOf(teamTheme) + step + THEME_ORDER.length) % THEME_ORDER.length;
    setTeamTheme?.(THEME_ORDER[next]);
  }, [teamTheme, setTeamTheme]);

  const toggleStories = () => {
    setStoryIndex((current) => current === null ? 0 : null);
    // Focus the equivalent control in the new view, including after Escape.
    requestAnimationFrame(() => toggle.current?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    if (!active || !revealed) return;
    const onKey = (event) => {
      if (event.defaultPrevented || event.metaKey || event.altKey || event.ctrlKey ||
        event.target?.closest?.("input, textarea, select, [contenteditable='true']")) return;
      if (event.key === "Escape" && reading) toggleStories();
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        switchTeam(event.key === "ArrowRight" ? 1 : -1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, revealed, reading, switchTeam]);

  const onTouchEnd = (event) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || !active || !revealed) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    if (Math.abs(dx) > Math.max(56, Math.abs(end.clientY - start.clientY) * 1.5)) switchTeam(dx < 0 ? 1 : -1);
  };

  return <section
    id="top" className="hero-poster spatial-hero-stage" data-testid="hero-section"
    data-team={teamTheme} data-stories={reading} data-revealed={revealed}
    onTouchStart={(event) => { touchStart.current = event.touches.length === 1 ? event.touches[0] : null; }}
    onTouchEnd={onTouchEnd}
    onPointerMove={(event) => {
      if (event.pointerType === "touch") return;
      pointerX.set(2 * event.clientX / window.innerWidth - 1);
      pointerY.set(2 * event.clientY / window.innerHeight - 1);
    }}
    onPointerLeave={() => { pointerX.set(0); pointerY.set(0); }}
  >
    <NightCircuit team={teamTheme} />
    <div className="hero-portrait" data-testid="hero-figure-anchor">
      <div className="hero-figure" style={{ aspectRatio: layout.ratio }} data-testid="hero-lewis-cutout">
        <HeroRelief key={teamTheme} era={teamTheme} src={layout.img} lightX={lightX} lightY={lightY} />
        {reading && layout.spots.map(({ id, top, left }, index) => (
          <button
            type="button" key={id} className="hero-spot" style={{ top, left }}
            aria-label={ERA_CONTENT[teamTheme][id].title} aria-pressed={storyIndex === index}
            onClick={() => setStoryIndex(index)} data-testid={`hero-hotspot-${id}`}
          >0{index + 1}</button>
        ))}
      </div>
    </div>
    <div className="hero-editorial" data-testid="hero-editorial-column">
      {reading ? (
        <DriverStory team={teamTheme} index={storyIndex} setIndex={setStoryIndex} onBack={toggleStories} backRef={toggle} />
      ) : <>
        <div className="hero-honours">
          <span aria-hidden="true">{Array.from({ length: CAREER.titles }, (_, i) => <Star key={i} />)}</span>
          {CAREER.titles}× World Champion
        </div>
        <HeroTitle />
        <div className="hero-actions">
          <button className="hero-explore" type="button" onClick={explore} data-testid="explore-legacy-button">
            Explore the legacy <ArrowRight />
          </button>
          <button className="hero-stories" type="button" ref={toggle} onClick={toggleStories}>
            <ScanFace /> Driver stories
          </button>
        </div>
      </>}
    </div>
    <CareerStrip team={teamTheme} switchTeam={switchTeam} />
  </section>;
}
