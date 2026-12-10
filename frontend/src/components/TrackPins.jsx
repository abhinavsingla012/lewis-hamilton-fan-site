import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CIRCUIT_CHAPTERS, SILVERSTONE_PATH } from "../data/circuitRoute";
import { setChapterUrl } from "../data/chapterUrl";

const SHORT = { moment: "SILVERSTONE ’24", footer: "FINALE" };
const pad = (value) => String(value).padStart(2, "0");

/** Gate positions in the silhouette's own SVG space, sampled once from the circuit path. */
export const trackAnchors = () => {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", SILVERSTONE_PATH);
  const total = path.getTotalLength();
  return CIRCUIT_CHAPTERS.map((chapter) => {
    const point = path.getPointAtLength(chapter.path * total);
    return { key: chapter.key, x: point.x, y: point.y };
  });
};

const go = (key) => {
  setChapterUrl(key, { push: true });
  window.__spatialGo?.(key);
};

/**
 * Chapter gates standing on the hero's Silverstone silhouette. The anchors live inside the tilted
 * SVG (rendered by HeroStage); this layer projects them to screen space and stands a pin on each.
 */
export const TrackPins = ({ sectionRef, revealed }) => {
  const [pins, setPins] = useState([]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;
    let frame = 0;
    const measure = () => {
      const host = section.getBoundingClientRect();
      if (!host.width) return;
      const next = [];
      section.querySelectorAll(".hw-pin-anchor").forEach((anchor) => {
        const box = anchor.getBoundingClientRect();
        const x = box.left + box.width / 2 - host.left;
        next.push({ key: anchor.dataset.key, x, y: box.top + box.height / 2 - host.top, side: x > host.width * 0.55 ? "left" : "center" });
      });
      setPins(next);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    measure();
    frame = requestAnimationFrame(measure);
    const observer = new ResizeObserver(schedule);
    observer.observe(section);
    window.addEventListener("resize", schedule);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener("resize", schedule); };
  }, [sectionRef]);

  const byKey = useMemo(() => Object.fromEntries(pins.map((pin) => [pin.key, pin])), [pins]);

  return <div className="hw-track-pins" data-testid="hero-track-pins">
    {CIRCUIT_CHAPTERS.map((chapter, i) => {
      const pin = byKey[chapter.key];
      if (!pin) return null;
      return <motion.div
        key={chapter.key}
        className="hw-pin-slot"
        data-side={pin.side}
        style={{ left: pin.x, top: pin.y }}
        initial={{ opacity: 0, y: 14 }}
        animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
        transition={{ delay: 1.15 + i * 0.07, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      >
        <i className="hw-pin-base" aria-hidden="true" />
        <i className="hw-pin-stem" aria-hidden="true" />
        <motion.button
          type="button"
          className="hw-pin"
          style={{ x: pin.side === "left" ? 0 : "-50%" }}
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => go(chapter.key)}
          aria-label={`Go to chapter ${pad(i + 1)} ${chapter.label}`}
          data-testid={`hero-track-pin-${chapter.key}`}
        ><b>{pad(i + 1)}</b><strong>{SHORT[chapter.key] ?? chapter.label}</strong></motion.button>
      </motion.div>;
    })}
  </div>;
};
