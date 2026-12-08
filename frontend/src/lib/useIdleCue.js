import { useEffect, useRef, useState } from "react";
import { CIRCUIT_CHAPTERS } from "../data/circuitRoute";
import { isWayfindingLearned } from "./wayfinding";

const IDLE_MS = 6000;
const EVENTS = ["wheel", "keydown", "touchstart", "pointerdown"];

/** True after 6s of rest on a chapter that has a next one; retires once wayfinding is learned. */
export const useIdleCue = (route) => {
  const { activeKey = "top", targetKey = "top", isTraveling = false, isCircuitOverview = false } = route || {};
  const index = CIRCUIT_CHAPTERS.findIndex((chapter) => chapter.key === activeKey);
  const inChapters = activeKey !== "top" || (isTraveling && targetKey !== "top");
  const hasNext = index >= 0 ? index + 1 < CIRCUIT_CHAPTERS.length : activeKey === "circuit";
  const [idle, setIdle] = useState(false);
  const timer = useRef(0);

  useEffect(() => {
    setIdle(false);
    window.clearTimeout(timer.current);
    if (!inChapters || isTraveling || isCircuitOverview || !hasNext || isWayfindingLearned()) return undefined;
    const arm = () => {
      window.clearTimeout(timer.current);
      setIdle(false);
      timer.current = window.setTimeout(() => setIdle(true), IDLE_MS);
    };
    arm();
    EVENTS.forEach((name) => window.addEventListener(name, arm, { passive: true, capture: true }));
    return () => {
      window.clearTimeout(timer.current);
      EVENTS.forEach((name) => window.removeEventListener(name, arm, { capture: true }));
    };
  }, [activeKey, isTraveling, isCircuitOverview, inChapters, hasNext]);

  return idle && hasNext;
};
