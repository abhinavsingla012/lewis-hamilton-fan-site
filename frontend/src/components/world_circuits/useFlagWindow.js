import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export const useFlagWindow = (circuits, selectedId) => {
  const selectedIndex = circuits.findIndex(c => c.id === selectedId);
  const maxStart = Math.max(0, circuits.length - 4);
  const root = useRef(null), direction = useRef(1), gesture = useRef(null), dragged = useRef(false);
  const pendingFocus = useRef(null);
  const [focusRevision, setFocusRevision] = useState(0);
  const [start, setStart] = useState(() => Math.max(0, Math.min(selectedIndex - 1, maxStart)));
  const shift = useCallback(amount => {
    direction.current = Math.sign(amount);
    const focused = document.activeElement;
    if (root.current?.contains(focused) && focused.hasAttribute("data-circuit-index")) pendingFocus.current = Number(focused.dataset.circuitIndex);
    setStart(current => Math.max(0, Math.min(current + amount, maxStart)));
  }, [maxStart]);
  useLayoutEffect(() => {
    if (pendingFocus.current === null) return;
    const index = Math.max(start, Math.min(pendingFocus.current, start + 3));
    root.current?.querySelector(`[data-circuit-index="${index}"]`)?.focus({ preventScroll: true });
    pendingFocus.current = null;
  }, [start, focusRevision]);
  useLayoutEffect(() => {
    const windowElement = root.current?.querySelector(".wc-flag-window");
    if (!windowElement || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const animation = windowElement.animate([{ opacity: .5, transform: `translateY(${direction.current * 7}px)` }, { opacity: 1, transform: "translateY(0)" }], { duration: 200, easing: "ease-out" });
    return () => animation.cancel();
  }, [start]);
  useEffect(() => {
    if (selectedIndex < 0) return;
    setStart(current => selectedIndex >= current && selectedIndex < current + 4 ? current : Math.max(0, Math.min(selectedIndex - 1, maxStart)));
  }, [selectedIndex, maxStart]);
  useEffect(() => {
    const element = root.current;
    let accumulated = 0, previousTime = 0;
    const wheel = event => {
      if (event.ctrlKey || !event.deltaY) return;
      event.preventDefault();
      const now = performance.now();
      if (now - previousTime < 180) return;
      if (now - previousTime > 500 || Math.sign(accumulated) !== Math.sign(event.deltaY)) accumulated = 0;
      accumulated += event.deltaY;
      if (Math.abs(accumulated) < 18) return;
      shift(Math.sign(accumulated)); accumulated = 0; previousTime = now;
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [shift]);
  const focusIndex = index => {
    const next = Math.max(0, Math.min(index, circuits.length - 1));
    pendingFocus.current = next;
    setStart(current => next < current ? next : next >= current + 4 ? Math.min(next - 3, maxStart) : current);
    setFocusRevision(current => current + 1);
  };
  const onKeyDown = event => {
    if (["Enter", " ", "Spacebar"].includes(event.key)) { event.stopPropagation(); return; }
    const steps = { ArrowDown: 1, ArrowUp: -1, PageDown: 4, PageUp: -4 };
    if (!(event.key in steps) && !["Home", "End"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const item = event.target.closest("[data-circuit-index]");
    const current = item ? Number(item.dataset.circuitIndex) : start;
    if (event.key === "Home") focusIndex(0);
    else if (event.key === "End") focusIndex(circuits.length - 1);
    else if (item) focusIndex(current + steps[event.key]);
    else shift(steps[event.key]);
  };
  const onPointerDown = event => {
    if (event.button !== 0 || !event.isPrimary) return;
    gesture.current = { id: event.pointerId, y: event.clientY };
    dragged.current = false;
  };
  const onPointerMove = event => {
    const active = gesture.current;
    if (!active || active.id !== event.pointerId) return;
    const delta = active.y - event.clientY;
    if (Math.abs(delta) < 38) return;
    event.preventDefault();
    dragged.current = true; active.y = event.clientY;
    shift(Math.sign(delta));
  };
  const onClickCapture = event => {
    if (dragged.current && event.detail !== 0) { event.preventDefault(); event.stopPropagation(); }
  };
  return { root, start, maxStart, direction: direction.current, shift,
    handlers: { onKeyDown, onPointerDown, onPointerMove, onClickCapture,
      onPointerUp: () => { gesture.current = null; }, onPointerCancel: () => { gesture.current = null; }, onPointerLeave: () => { gesture.current = null; } } };
};