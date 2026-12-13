import { useEffect, useRef } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { buildCar } from "./buildCar";

function dispose(root) {
  const materials = new Set();
  root.traverse(node => {
    node.geometry?.dispose();
    if (node.material) materials.add(node.material);
  });
  materials.forEach(material => {
    material.map?.dispose();
    material.dispose();
  });
}

function studio(canvas, onFailure) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .82;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new T.Scene();
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, .035);
  scene.environment = environment.texture;
  scene.environmentIntensity = .84;
  room.dispose();
  pmrem.dispose();

  const key = new T.DirectionalLight(0xfff7ed,1.75);
  key.position.set(-3,6,4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera, {left:-3, right:3, bottom:-2.5, top:2.5, near:3, far:13});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = .008;
  key.shadow.bias = -.00025;
  // The car is stationary. Orbiting only changes the camera.
  key.shadow.autoUpdate = false;
  const rim = new T.DirectionalLight(0xd9ebff,2.1);
  rim.position.set(2,3,-5);
  scene.add(key,rim);
  const camera = new T.PerspectiveCamera(28,1,.1,60);
  const controls = new OrbitControls(camera,canvas);
  controls.enablePan = false;
  controls.minPolarAngle = .12;
  controls.maxPolarAngle = Math.PI/2-.045;
  controls.rotateSpeed = .65;
  controls.target.set(-.12,.45,0);
  // Frame the full chassis at the reference distance, even in overhead views.
  // Zoom changes the actual camera distance independently of this framing.
  const bounds = new T.Box3(new T.Vector3(-2.76,0,-1.07),new T.Vector3(2.36,1.08,1.07));
  const corners = Array.from({length: 8}, (_,i) =>
    new T.Vector3(i & 1 ? bounds.max.x : bounds.min.x, i & 2 ? bounds.max.y : bounds.min.y, i & 4 ? bounds.max.z : bounds.min.z));
  const local = new T.Vector3();
  const draw = () => {
    camera.updateMatrixWorld();
    const distance = controls.getDistance();
    let tangent = 0;
    for (const point of corners) {
      local.copy(point).applyMatrix4(camera.matrixWorldInverse);
      const extent = Math.max(Math.abs(local.x)/camera.aspect,Math.abs(local.y));
      tangent = Math.max(tangent, extent/(8-distance-local.z));
    }
    camera.fov = 2*Math.atan(tangent*1.028)*180/Math.PI;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  };
  const home = () => {
    camera.zoom = 1;
    camera.position.copy(controls.target).add(new T.Vector3(-.49,.26,1).normalize().multiplyScalar(8));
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
  controls.maxDistance = 11;
  controls.addEventListener("change",draw);
  canvas.addEventListener("webglcontextlost",onFailure);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  home();
  let model;
  return {
    home, zoom, controls,
    select(car) {
      if (model) { scene.remove(model); dispose(model); }
      model = buildCar(car);
      scene.add(model);
      key.shadow.needsUpdate = true;
      resize();
    },
    destroy() {
      canvas.removeEventListener("webglcontextlost",onFailure);
      observer.disconnect();
      controls.removeEventListener("change",draw);
      controls.dispose();
      if (model) dispose(model);
      key.shadow.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}

export default function CarStudio({ car, onFailure }) {
  const canvas = useRef(null);
  const view = useRef(null);
  useEffect(() => {
    try {
      view.current = studio(canvas.current,onFailure);
    } catch {
      onFailure();
      return;
    }
    return () => { view.current.destroy(); view.current = null; };
  }, [onFailure]);
  useEffect(() => { view.current?.select(car); }, [car]);
  function navigate(event) {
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
  return <div className="car-studio" data-spatial-interactive="true">
    <canvas ref={canvas} tabIndex={0} onKeyDown={navigate}
      aria-label={`3D study of the ${car.year} ${car.team} ${car.model}. Drag or use arrow keys to rotate, plus and minus to zoom, Home to reset.`} />
    <div className="car-tools">
      <button type="button" aria-label="Zoom out" onClick={() => view.current.zoom(1.25)}><Minus size={16}/></button>
      <button type="button" aria-label="Zoom in" onClick={() => view.current.zoom(.8)}><Plus size={16}/></button>
      <button type="button" aria-label="Reset view" onClick={() => view.current.home()}><RotateCcw size={15}/></button>
    </div>
  </div>;
}
