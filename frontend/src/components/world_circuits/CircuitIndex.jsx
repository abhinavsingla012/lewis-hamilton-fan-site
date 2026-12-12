import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";

const normalize = value => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const horizontal = el => el.scrollWidth > el.clientWidth;

export function CircuitIndex({ circuits, selectedId, onSelect }) {
  const [query, setQuery] = useState("");
  const [edges, setEdges] = useState({ first: true, last: false });
  const list = useRef(null);
  const drag = useRef(null);
  const input = useRef(null);
  const term = normalize(query.trim());
  const matches = circuits.filter(c => normalize([c.locality, c.name, c.country, c.id].join(" ")).includes(term));

  // Keep the chapter's scroll position untouched. The same list runs horizontally on phones.
  const updateEdges = useCallback(() => {
    const el = list.current;
    const [position, end] = horizontal(el)
      ? [el.scrollLeft, el.scrollWidth - el.clientWidth]
      : [el.scrollTop, el.scrollHeight - el.clientHeight];
    const first = position < 1, last = position >= end - 1;
    setEdges(old => old.first === first && old.last === last ? old : { first, last });
  }, []);
  // Touch uses native momentum. Capture a mouse only once it moves so a normal click still selects.
  const beginDrag = event => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const el = event.currentTarget;
    drag.current = { x: event.clientX, y: event.clientY, top: el.scrollTop, left: el.scrollLeft };
  };
  const moveDrag = event => {
    if (!drag.current || !(event.buttons & 1)) return;
    const el = event.currentTarget;
    const { x, y, top, left } = drag.current;
    const dx = x - event.clientX, dy = y - event.clientY;
    if (Math.abs(horizontal(el) ? dx : dy) < 5 && !el.hasPointerCapture(event.pointerId)) return;
    el.setPointerCapture(event.pointerId);
    el.dataset.dragging = "true";
    el.scrollTo({ left: left + dx, top: top + dy, behavior: "instant" });
  };
  const endDrag = event => {
    drag.current = null;
    delete event.currentTarget.dataset.dragging;
  };
  const page = step => {
    const el = list.current;
    const distance = horizontal(el) ? { left: step * el.clientWidth * .85 } : { top: step * el.clientHeight * .85 };
    el.scrollBy(distance);
  };
  useLayoutEffect(() => {
    const el = list.current;
    const align = () => {
      const active = el.querySelector('[aria-pressed="true"]');
      if (!term && active) {
        if (horizontal(el)) el.scrollTo({ left: active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2, behavior: "instant" });
        else el.scrollTo({ top: active.offsetTop - (el.clientHeight - active.offsetHeight) / 2, behavior: "instant" });
      } else el.scrollTo({ top: 0, left: 0, behavior: "instant" });
      updateEdges();
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(el);
    return () => observer.disconnect();
  }, [selectedId, term, updateEdges]);

  useEffect(() => {
    // A pin on the globe can select a circuit outside the current search.
    setQuery("");
  }, [selectedId]);

  const select = id => {
    setQuery("");
    onSelect(id);
  };
  const navigate = event => {
    const buttons = [...list.current.querySelectorAll("button")];
    if (!buttons.length) return;
    const index = buttons.indexOf(event.target);
    const targets = {
      ArrowDown: index + 1, ArrowRight: index + 1, ArrowUp: index - 1, ArrowLeft: index - 1,
      PageDown: index + 4, PageUp: index - 4, Home: 0, End: buttons.length - 1,
    };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    buttons[Math.max(0, Math.min(targets[event.key], buttons.length - 1))].focus();
  };

  return <aside className="wc-index" aria-label="Circuit directory" data-spatial-interactive data-lenis-prevent>
    <div className="wc-index-head">
      <span>Circuits <b>{matches.length}</b></span>
      <button onClick={() => page(-1)} disabled={edges.first} aria-label="Previous circuits"><ChevronUp /></button>
      <button onClick={() => page(1)} disabled={edges.last} aria-label="More circuits"><ChevronDown /></button>
    </div>
    <div className="wc-search">
      <Search size={15} aria-hidden="true" />
      <input ref={input} type="text" placeholder="Find a circuit" aria-label="Search circuits, cities or countries"
        value={query} onChange={event => setQuery(event.target.value)}
        onKeyDown={event => {
          if (event.key === "Escape") setQuery("");
          if (event.key === "Enter" && matches.length) { select(matches[0].id); input.current.blur(); }
          if (event.key === "ArrowDown") list.current.querySelector("button")?.focus();
        }} />
      {query && <button onClick={() => { setQuery(""); input.current.focus(); }} aria-label="Clear search"><X size={14} /></button>}
    </div>
    <div className="wc-list" ref={list} onKeyDown={navigate} onScroll={updateEdges}
      onPointerDown={beginDrag} onPointerMove={moveDrag} onPointerUp={endDrag}
      onPointerCancel={endDrag} onLostPointerCapture={endDrag} onPointerLeave={endDrag}>
      {matches.map(c => (
        <button key={c.id} className="wc-venue" onClick={() => select(c.id)} aria-pressed={selectedId === c.id}
          aria-label={`${c.locality}, ${c.country} — ${c.name}`} title={c.name} data-testid={`circuit-flag-${c.id}`}>
          <img className="wc-flag" src={`/world-circuits/flag-${c.country_code}.svg`} alt="" draggable="false" />
          <span><b>{c.locality}</b><small>{c.country}</small></span>
          <i aria-hidden="true" style={{ maskImage: `url("${c.image}")` }} />
        </button>
      ))}
      {!matches.length && <p role="status">No matching circuits</p>}
    </div>
  </aside>;
}
