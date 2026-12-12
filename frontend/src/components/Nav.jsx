import { useEffect, useRef } from "react";
import { Menu, X } from "lucide-react";
import { TeamThemeSwitcher } from "./TeamThemeSwitcher";
import { LapCounter } from "./LapCounter";
import { CIRCUIT_CHAPTERS } from "../data/circuitRoute";
import { CAREER } from "../data/career";
import { chapterPath, setChapterUrl } from "../data/chapterUrl";

/** Each chapter's colour world, shown as a swatch in the EXPLORE menu. */
const WORLDS = {
  legacy: "#151517", "world-circuits": "#92999f", cars: "#0c0c0c", gallery: "#e8dfd1", records: "#1d1d20",
  milestones: "var(--acid)", tracks: "#ecebe6", moment: "#0b0b0b", quotes: "#7637ff", victories: "#080808", footer: "var(--acid)",
};
const pad = (value) => String(value).padStart(2, "0");

/* Desktop (≥1024px): team switcher centred, numbered lap counter on the right, no hamburger. Below: EXPLORE panel. */
export const Nav = ({ open, setOpen, teamTheme, setTeamTheme, route }) => {
  const go = (id) => {
    const key = id.toLowerCase();
    setChapterUrl(key, { push: true });
    window.__spatialGo?.(key);
    setOpen(false);
  };
  useEffect(() => { const close = () => setOpen(false); window.addEventListener("popstate", close); return () => window.removeEventListener("popstate", close); }, [setOpen]);
  const toggleRef = useRef(null);
  const panelRef = useRef(null);
  const wasOpen = useRef(false);
  /* The menu is modal: the page behind is inert (see SpatialExperience), focus moves into the panel,
     Tab cycles between the close button and the chapter links, and focus returns to the toggle on close. */
  useEffect(() => {
    if (!open) {
      if (wasOpen.current && (document.activeElement === document.body || panelRef.current?.contains(document.activeElement) === false)) toggleRef.current?.focus();
      wasOpen.current = false;
      return undefined;
    }
    wasOpen.current = true;
    const frame = requestAnimationFrame(() => panelRef.current?.querySelector("a")?.focus());
    const onKey = (event) => {
      if (event.key === "Escape") { setOpen(false); toggleRef.current?.focus(); return; }
      if (event.key !== "Tab") return;
      const stops = [toggleRef.current, ...(panelRef.current?.querySelectorAll("a[href], button") || [])].filter(Boolean);
      const index = stops.indexOf(document.activeElement);
      const nextIndex = index === -1 ? 0 : (index + (event.shiftKey ? -1 : 1) + stops.length) % stops.length;
      event.preventDefault();
      stops[nextIndex].focus();
    };
    window.addEventListener("keydown", onKey);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("keydown", onKey); };
  }, [open, setOpen]);
  const activeKey = route?.activeKey;
  return <>
    <header className="site-nav" data-testid="site-navigation">
      <button className="wordmark" onClick={() => go("top")} data-testid="home-logo-button" aria-label="Back to top"><span>LEWIS</span><strong>HAMILTON</strong></button>
      <div className="nav-right">
        <TeamThemeSwitcher theme={teamTheme} onChange={setTeamTheme}/>
        <LapCounter route={route} onNavigate={go} />
        <button ref={toggleRef} className="menu-button" onClick={() => setOpen(!open)} data-testid="menu-toggle-button" aria-label={open ? "Close chapter menu" : "Open chapter menu"} aria-expanded={open} aria-controls="chapter-menu">{open ? <X size={22} /> : <Menu size={22} />}<span>{open ? "CLOSE" : "EXPLORE"}</span></button>
      </div>
    </header>
    {open && <div ref={panelRef} id="chapter-menu" className="menu-panel" role="dialog" aria-modal="true" aria-label="Chapter menu" data-testid="navigation-menu-panel">
      <p className="eyebrow" data-testid="navigation-menu-label">THE ARCHIVE / {CAREER.span} · {CIRCUIT_CHAPTERS.length} CHAPTERS</p>
      <nav className="menu-grid" aria-label="Chapters">
        {CIRCUIT_CHAPTERS.map((chapter, i) => <a
          key={chapter.key}
          href={chapterPath(chapter.key)}
          className={activeKey === chapter.key ? "is-current" : ""}
          aria-current={activeKey === chapter.key ? "page" : undefined}
          style={{ "--i": i, "--world": WORLDS[chapter.key] }}
          onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return; event.preventDefault(); go(chapter.key); }}
          onKeyDown={(event) => { if (event.key === " ") { event.preventDefault(); go(chapter.key); } }}
          data-testid={`navigation-${chapter.key}-button`}
        ><span>{pad(i + 1)}</span><strong>{chapter.label}</strong><small>{chapter.teaser}</small><i className="menu-swatch" aria-hidden="true" /></a>)}
      </nav>
      <p className="menu-note" data-testid="navigation-menu-note">An independent fan-made tribute to Sir Lewis Hamilton.</p>
    </div>}
  </>;
};
