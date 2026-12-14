import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { prepareVisibility, studioFloor, studioLight } from "./studioLighting";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { chassisUrl, loadChassis } from "./chassis";
import { powertrain } from "./powertrain";
import { buildCar } from "./buildCar";
import { carAngle, homeDistance, frameCar, studioAspect } from "./studioCamera";

function dispose(root) {
  const materials = new Set();
  root.traverse(node => {
    node.geometry?.dispose();
    if (Array.isArray(node.material)) node.material.forEach(m => materials.add(m));
    else if (node.material) materials.add(node.material);
  });
  const textures = new Set();
  materials.forEach(material => {
    Object.values(material).forEach(value => { if (value?.isTexture) textures.add(value); });
    material.dispose();
  });
  textures.forEach(texture => {
    texture.dispose();
    texture.image?.close?.();
  });
}

function studio(canvas, onFailure, onHomeChange) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = .94;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new T.Scene();
  let environment = studioLight(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = .93;
  const floor = studioFloor();
  scene.add(floor);

  const key = new T.DirectionalLight(0xfff6ed,1.63);
  key.position.set(-4,6,3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera, {left:-3, right:3, bottom:-2.5, top:2.5, near:3, far:13});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = .008;
  key.shadow.bias = -.00025;
  // The car is stationary. Orbiting only changes the camera.
  key.shadow.autoUpdate = false;
  const rim = new T.DirectionalLight(0xe1edff,1.19);
  rim.position.set(1,2,-5);
  scene.add(key,rim);
  const camera = new T.PerspectiveCamera(28,1,.1,60);
  const controls = new OrbitControls(camera,canvas);
  controls.enablePan = false;
  controls.minPolarAngle = .12;
  controls.maxPolarAngle = Math.PI/2-.045;
  controls.rotateSpeed = .65;
  controls.target.set(-.12,.45,0);
  // Fit the projected outline of the car, ignoring the floor and soft
  // shadows. Measure at the home distance so user zoom stays independent.
  const homeEye = new T.Vector3(...carAngle).setLength(homeDistance).add(controls.target);
  let atHome = true;
  let mode = "Car";
  const samples = [];
  const local = new T.Vector3();
  const draw = () => {
    if (!samples.length) return;
    camera.updateMatrixWorld();
    const resting = mode === "Car" && camera.position.distanceToSquared(homeEye) < 1e-10;
    if (resting !== atHome) {
      atHome = resting;
      onHomeChange(resting);
    }
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (mode === "Car") {
      const aspect = Math.min(studioAspect, camera.aspect);
      const frame = frameCar(samples,camera.matrixWorldInverse,controls.getDistance(),aspect,local);
      const width = h*aspect;
      camera.fov = 2*Math.atan(frame.half)*180/Math.PI;
      camera.setViewOffset(w,h,frame.shiftX*width,-frame.shiftY*width,w,h);
    } else {
      const detail = mode === "Cockpit" ? .58 : 1.24;
      camera.fov = 2*Math.atan(detail/homeDistance*Math.max(.69,1/camera.aspect))*180/Math.PI;
      camera.clearViewOffset();
    }
    renderer.render(scene,camera);
  };
  const home = () => {
    camera.zoom = 1;
    const cockpit = mode === "Cockpit", engine = mode === "Engine";
    controls.target.set(cockpit ? -.266 : engine ? .682 : -.12,cockpit ? .558 : .45,0);
    const angle = cockpit ? [.67,1.63,.29] : engine ? [.34,1.21,1] : carAngle;
    camera.position.copy(controls.target).add(new T.Vector3(...angle).normalize().multiplyScalar(homeDistance));
    camera.updateProjectionMatrix();
    controls.update();
    draw();
  };
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w,h,false);
    camera.aspect = w/h;

    draw();
  };
  const zoom = factor => {
    const offset = camera.position.clone().sub(controls.target);
    camera.position.copy(controls.target).addScaledVector(offset,factor);
    controls.update();
  };
  controls.minDistance = 3.6;
  controls.maxDistance = 18;
  controls.addEventListener("change",draw);
  canvas.addEventListener("webglcontextlost",onFailure);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  home();
  let model, pending;
  let closed = false;
  // Keep the softbox rig usable while the measured studio panorama loads.
  new HDRLoader().load("/images/cars/studio_small_09_1k.hdr", texture => {
    if (!closed) {
      const measured = studioLight(renderer,texture);
      environment.dispose();
      environment = measured;
      scene.environment = measured.texture;
      draw();
    }
    texture.dispose();
  }, undefined, () => { /* The softbox rig remains active. */ });

  function install(next) {
    // Keep shared shader programs alive until the next chassis has rendered.
    const previous = model;
    if (previous) scene.remove(previous);
    model = next;
    scene.add(model);
    model.updateMatrixWorld();
    samples.length = 0;
    model.traverse(mesh => {
      if (!mesh.visible || !mesh.isMesh || mesh.material.transparent && !mesh.material.depthWrite) return;
      mesh.geometry.computeBoundingBox();
      const {min,max} = mesh.geometry.boundingBox;
      for(let i=0;i<8;i++) {
        samples.push(new T.Vector3(i&1 ? max.x : min.x, i&2 ? max.y : min.y,
          i&4 ? max.z : min.z).applyMatrix4(mesh.matrixWorld));
      }
    });
    key.shadow.needsUpdate = true;
    resize();
    if (previous) dispose(previous);
  }
  return {
    home, zoom, controls,
    select(car, nextMode) {
      if (nextMode !== mode) {
        mode = nextMode;
        samples.length = 0;
        home();
      }
      pending?.abort();
      const localCar = buildCar(car);
      if (mode === "Engine") {
        // The exterior bake includes shadows from the removable panels.
        // Keep real-time shadows in this view instead.
        for (const part of localCar.children) if (part.name === "bodywork") part.visible=false;
        localCar.add(powertrain(car));
        install(localCar);
        return;
      }
      const applyVisibility = prepareVisibility(localCar);
      const url = chassisUrl(car.id);
      pending = new AbortController();
      const { signal } = pending;
      fetch(`/images/cars/lighting/${car.id}.bin`,{signal})
        .then(response => response.ok ? response.arrayBuffer() : null)
        .then(buffer => {
          if (buffer && !signal.aborted && model === localCar &&
              applyVisibility(new Uint8Array(buffer))) draw();
        }).catch(() => { /* The procedural shadows remain available offline. */ });
      install(localCar);
      if (!url) return;
      loadChassis(car.id,url,signal).then(next => {
        if (signal.aborted) dispose(next);
        else install(next);
      }).catch(error => {
        if (!signal.aborted) console.warn("Using local chassis",car.id,error);
      });
    },
    destroy() {
      closed = true;
      pending?.abort();
      canvas.removeEventListener("webglcontextlost",onFailure);
      observer.disconnect();
      controls.removeEventListener("change",draw);
      controls.dispose();
      if (model) dispose(model);
      floor.geometry.dispose();
      floor.dispose();
      key.shadow.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}

export default function CarStudio({ car, onFailure, onPhoto }) {
  const [mode,setMode] = useState("Car");
  const [atHome,setAtHome] = useState(true);
  const [loaded,setLoaded] = useState(null);
  const portrait = chassisUrl(car.id) ? null : `/images/cars/studio/${car.id}.webp`;
  const showPortrait = portrait && loaded === car.id && mode === "Car" && atHome;
  const canvas = useRef(null);
  const view = useRef(null);
  useEffect(() => () => {
    view.current?.destroy();
    view.current = null;
  }, []);
  useEffect(() => {
    // Coalesce rapid selections and avoid creating two contexts when
    // development StrictMode replays the initial effect.
    const frame = requestAnimationFrame(() => {
      try {
        view.current ??= studio(canvas.current,onFailure,setAtHome);
        view.current.select(car,mode);
      } catch (error) {
        console.warn("Unable to render chassis",car.id,error);
        onFailure();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [car,mode,onFailure]);
  function navigate(event) {
    if (!view.current) return;
    const { controls, home, zoom } = view.current;
    switch(event.key) {
      case "ArrowLeft": controls.rotateLeft(.2); break;
      case "ArrowRight": controls.rotateLeft(-.2); break;
      case "ArrowUp": controls.rotateUp(.15); break;
      case "ArrowDown": controls.rotateUp(-.15); break;
      case "+": case "=": zoom(.8); break;
      case "-": zoom(1.25); break;
      case "Home": home(); break;
      default: return;
    }
    event.preventDefault();
    controls.update();
  }
  return <>
    <div className={showPortrait ? "car-studio is-portrait" : "car-studio"}
      style={showPortrait ? { "--portrait": `url("${portrait}")` } : undefined} data-spatial-interactive="true">
      <canvas ref={canvas} tabIndex={0} onKeyDown={navigate}
        aria-label={`${mode} view. 3D study of the ${car.year} ${car.team} ${car.model}. Drag or use arrow keys to rotate, plus and minus to zoom, Home to reset.`} />
      {portrait && <img key={car.id} className="studio-portrait" alt="" draggable={false}
        src={portrait} onLoad={() => setLoaded(car.id)}
        onError={() => setLoaded(null)} />}
      {mode === "Engine" && <span className="engine-label">{car.powerUnit} · Illustrated layout</span>}
    </div>
    <figcaption className="studio-actions">
      <div className="car-tools">
        <button type="button" aria-label="Zoom out" onClick={() => view.current?.zoom(1.25)}><Minus size={16}/></button>
        <button type="button" aria-label="Zoom in" onClick={() => view.current?.zoom(.8)}><Plus size={16}/></button>
        <button type="button" aria-label="Reset view" onClick={() => view.current?.home()}><RotateCcw size={15}/></button>
      </div>
      <div className="car-views" role="group" aria-label="Inspect model">
        {["Car","Cockpit","Engine"].map(name =>
          <button key={name} type="button" aria-pressed={mode===name} onClick={() => setMode(name)}>{name}</button>)}
      </div>
      <button type="button" className="car-view" onClick={onPhoto}>Race photo</button>
    </figcaption>
  </>;
}
