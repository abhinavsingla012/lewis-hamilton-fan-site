import { Component, useCallback, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ArrowLeft, ArrowRight, Rotate3D } from "lucide-react";
import { useChapterStep } from "../lib/spatialInput";
import { CAREER } from "../data/career";
import { TITLES } from "../data/titles";
import { AscentStrip } from "./AscentStrip";
import { SevenCrowns } from "./legacy/SevenCrowns";

const last = TITLES.length + 1;

function useMedia(query) {
  const [media] = useState(() => window.matchMedia?.(query));
  const [matches, setMatches] = useState(!!media?.matches);
  useEffect(() => {
    const update = () => setMatches(media.matches);
    media?.addEventListener("change", update);
    return () => media?.removeEventListener("change", update);
  }, [media]);
  return matches;
}

function hasWebGL() {
  if (!window.WebGL2RenderingContext) return false;
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!context;
  } catch {
    return false;
  }
}

class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function Stats({ data, fields }) {
  return <dl className="lv-stats">
    {fields.map(field => <div key={field}><dt>{field}</dt><dd>{data[field]}</dd></div>)}
  </dl>;
}

function Narrative({ step, title }) {
  return <div className="lv-narrative" aria-live="polite" aria-atomic="true">
    <article key={step}>
      <h2 id="legacy-title" data-testid="legacy-section-title">
        {title?.year || (step ? "THE EIGHTH" : "SEVEN CROWNS")}<span>.</span>
      </h2>
      {title && <>
        <p className="lv-team"><i style={{ background: title.accent }} />{title.team} / {title.car}</p>
        <h3>{title.headline}</h3>
      </>}
      <p className="lv-copy">{title?.story || (step
        ? "Lewis Hamilton is chasing his eighth world championship with Ferrari."
        : "One world title with McLaren. Six with Mercedes.")}</p>
      {step !== last && <Stats data={title || CAREER} fields={title ? ["wins","poles","points"] : ["wins","poles","podiums","starts"]} />}
    </article>
  </div>;
}

export const LegacyVault = ({ isActive, teamTheme = "ferrari", seasons }) => {
  const [step, setStep] = useState(0);
  const [hover, onHover] = useState(null);
  const [webgl, setWebgl] = useState(hasWebGL);
  const phone = useMedia("(max-width: 849px)");
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const current = useRef(0);
  const spin = useRef({ delta: 0, dragging: false });
  const title = TITLES[step - 1];

  const onPick = useCallback(next => {
    if (next < 0 || next > last) return false;
    current.current = next;
    spin.current = { delta: 0, dragging: false };
    onHover(null);
    setStep(next);
    return true;
  }, []);
  const handleStep = useCallback(dir => onPick(current.current + dir), [onPick]);
  useChapterStep("legacy", isActive, handleStep);

  useEffect(() => {
    if (!isActive) return;
    const keydown = e => {
      if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey ||
        e.target?.closest?.("input, textarea, select, [contenteditable], .menu-panel")) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        if (handleStep(e.key === "ArrowLeft" ? -1 : 1)) e.preventDefault();
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [isActive,handleStep]);

  const start = e => {
    if (!title || reduced || !e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    spin.current = { dragging: true, x: e.clientX, delta: 0 };
  };
  const move = e => {
    if (!spin.current.dragging || !e.isPrimary) return;
    spin.current.delta += (e.clientX - spin.current.x) * .013;
    spin.current.x = e.clientX;
  };
  const stop = () => { spin.current.dragging = false; };
  const fail = () => setWebgl(false);
  const draggable = title && webgl && !reduced;
  return <section id="legacy" className="legacy-section" data-step={step} data-webgl={webgl}
    aria-labelledby="legacy-title" data-testid="legacy-section">
    {webgl ? <div className="lv-canvas" aria-hidden="true" data-testid="legacy-canvas-wrap"
      data-cursor={draggable ? "drag" : undefined} onPointerDown={start} onPointerMove={move}
      onLostPointerCapture={stop} onPointerUp={stop} onPointerCancel={stop}>
      <SceneBoundary onFailure={fail}>
        <Canvas camera={{ fov: 45, near: .1, far: 100 }} frameloop={isActive && !reduced ? "always" : "demand"}
          dpr={[1, phone ? 1.25 : 1.6]} gl={{ antialias: true, alpha: false }}
          onCreated={({gl}) => gl.domElement.addEventListener("webglcontextlost", fail, {once:true})}>
          <SevenCrowns {...{step,teamTheme,phone,reduced,spin,hover,onHover,onPick}} />
        </Canvas>
      </SceneBoundary>
    </div> : <div className="lv-list">
      {[...TITLES,null].map((item,i) => <button key={i} type="button" aria-pressed={step === i+1}
        onClick={() => onPick(i+1)}>{item?.year || "VIII"}<small>{item?.team || "FERRARI"}</small></button>)}
    </div>}
    <Narrative {...{step,title}} />
    <div className="lv-controls">
      <button type="button" onClick={() => handleStep(-1)} disabled={!step} aria-label="Previous championship"><ArrowLeft /></button>
      <span>0{step} <i>/ 0{last}</i></span>
      <button type="button" onClick={() => handleStep(1)} disabled={step === last} aria-label="Next championship"><ArrowRight /></button>
    </div>
    {draggable && <span className="lv-drag"><Rotate3D size={16} /> DRAG TO ROTATE</span>}
    <AscentStrip seasons={seasons} focusYear={title?.year} hoverYear={TITLES[hover]?.year}
      onPickTitle={year => onPick(TITLES.findIndex(item => item.year === year)+1)} />
  </section>;
};
