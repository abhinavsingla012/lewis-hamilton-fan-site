import { useEffect, useRef } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { prepareVisibility, studioFloor, studioLight } from "./studioLighting";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { chassisUrl, loadChassis } from "./chassis";
import { buildCar } from "./buildCar";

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

function studio(canvas, onFailure) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .82;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new T.Scene();
  let environment = studioLight(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = .96;
  const floor = studioFloor();
  scene.add(floor);

  const key = new T.DirectionalLight(0xfff7ed,1.55);
  key.position.set(-3,6,4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera, {left:-3, right:3, bottom:-2.5, top:2.5, near:3, far:13});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = .008;
  key.shadow.bias = -.00025;
  // The car is stationary. Orbiting only changes the camera.
  key.shadow.autoUpdate = false;
  const rim = new T.DirectionalLight(0xd9ebff,2.9);
  rim.position.set(2,3,-5);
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
  const homeDistance = 10;
  const samples = [];
  const local = new T.Vector3();
  const draw = () => {
    if (!samples.length) return;
    camera.updateMatrixWorld();
    const distance = controls.getDistance();
    let left=Infinity, right=-Infinity, top=-Infinity, bottom=Infinity;
    for (const point of samples) {
      local.copy(point).applyMatrix4(camera.matrixWorldInverse);
      const depth = homeDistance-distance-local.z;
      const x = local.x/depth, y = local.y/depth;
      left=Math.min(left,x);
      right=Math.max(right,x);
      bottom=Math.min(bottom,y);
      top=Math.max(top,y);
    }
    const halfHeight = Math.max((right-left)/camera.aspect,top-bottom)*.529;
    camera.fov = 2*Math.atan(halfHeight)*180/Math.PI;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    camera.setViewOffset(w,h,(left+right)*h/(4*halfHeight),-(top+bottom)*h/(4*halfHeight),w,h);
    renderer.render(scene,camera);
  };
  const home = () => {
    camera.zoom = 1;
    camera.position.copy(controls.target).add(new T.Vector3(-.61,.315,1).normalize().multiplyScalar(homeDistance));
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
  controls.maxDistance = 14;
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
      const generator = new T.PMREMGenerator(renderer);
      const measured = generator.fromEquirectangular(texture);
      generator.dispose();
      environment.dispose();
      environment = measured;
      scene.environment = measured.texture;
      scene.environmentIntensity = .67;
      scene.environmentRotation.y = 1.27;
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
      if (!mesh.isMesh || mesh.material.transparent && !mesh.material.depthWrite) return;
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
    select(car) {
      pending?.abort();
      const localCar = buildCar(car);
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
