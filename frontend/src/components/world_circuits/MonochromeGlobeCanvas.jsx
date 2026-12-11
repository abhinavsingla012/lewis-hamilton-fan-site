import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { borderGeometry, borderMaterial, locationVector, spaceCircuitPins } from "./globeGeometry";
import { createAtlasSurface } from "./atlasSurface";
import { createCircuitFlightArc } from "./circuitFlightArc";
import { WORLD_CIRCUIT_TEAMS } from "./worldCircuitThemes";

/** One lightweight WebGL scene. Selection flies the camera; drag cancels the flight. */
export const MonochromeGlobeCanvas = ({ countries, coastlines, terrain, circuits, selected, flightKey, autoRotate, isActive, teamTheme, onSelect, onManual, cardRef, connectorRef, pinRef, apiRef }) => {
  const host = useRef(null);
  const live = useRef({});
  live.current = { selected, flightKey, autoRotate, isActive, teamTheme, onSelect, onManual };
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const element = host.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" }); }
    catch { setFailed(true); return undefined; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute("data-testid", "world-globe-canvas");
    renderer.domElement.setAttribute("aria-hidden", "true");
    element.dataset.sceneId = THREE.MathUtils.generateUUID();
    element.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, .1, 50);
    // Leave enough room for the exterior degree ticks at the default zoom.
    const defaultDistance = 2.99;
    camera.position.copy(locationVector(selected.lat, selected.lng, defaultDistance));
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = .085;
    controls.minDistance = 2.05;
    controls.maxDistance = 4.4;
    controls.rotateSpeed = .65;
    controls.zoomSpeed = .55;
    controls.autoRotateSpeed = .45;
    controls.minPolarAngle = .05;
    controls.maxPolarAngle = Math.PI - .05;
    const { globe, terrainTexture } = createAtlasSurface(terrain);
    scene.add(globe);
    const boundaries = new THREE.LineSegments(borderGeometry(countries), borderMaterial());
    const coasts = new THREE.LineSegments(borderGeometry(coastlines), borderMaterial(true));
    scene.add(boundaries, coasts);
    const flightArc = createCircuitFlightArc();
    scene.add(flightArc.line);
    element.dataset.renderStyle = "obsidian-relief";
    element.dataset.geographyResolution = "50m";
    element.dataset.terrainWidth = String(terrain.width);
    element.dataset.atmosphereShells = "0";
    const dotGeometry = new THREE.SphereGeometry(.007, 10, 8);
    const dotMaterial = new THREE.MeshBasicMaterial({ color: "#39bfd0", transparent: true, opacity: .8 });
    const pins = circuits.map(c => { const m = new THREE.Mesh(dotGeometry, dotMaterial); m.position.copy(locationVector(c.lat, c.lng, 1.012)); m.userData.id = c.id; scene.add(m); return m; });
    const beacon = new THREE.Group();
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.010, 16, 12), new THREE.MeshBasicMaterial({ color: "#ffb703" }));
    tip.position.z = .115;
    const stem = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, .115)]), new THREE.LineBasicMaterial({ color: "#d6a249", transparent: true, opacity: .7 }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(.024, .027, 48), new THREE.MeshBasicMaterial({ color: "#ffb703", side: THREE.DoubleSide, transparent: true, opacity: .85 }));
    const pulse = new THREE.Mesh(new THREE.RingGeometry(.027, .029, 48), new THREE.MeshBasicMaterial({ color: "#d49b36", side: THREE.DoubleSide, transparent: true, opacity: .45, depthWrite: false }));
    beacon.add(tip, stem, ring, pulse);
    scene.add(beacon);
    const palettes = Object.fromEntries(Object.entries(WORLD_CIRCUIT_TEAMS).map(([key, value]) => [key, Object.fromEntries(Object.entries(value).filter(([name]) => name !== "name").map(([name, hex]) => [name, new THREE.Color(hex)]))]));
    const paintTheme = (key, blend) => {
      const palette = palettes[key];
      boundaries.material.uniforms.ink.value.lerp(palette.border, blend);
      coasts.material.uniforms.ink.value.lerp(palette.coast, blend);
      const surface = globe.material.uniforms;
      surface.lowland.value.lerp(palette.lowland, blend);
      surface.highland.value.lerp(palette.highland, blend);
      surface.ocean.value.lerp(palette.ocean, blend);
      surface.accent.value.lerp(palette.accent, blend);
      surface.foil.value.lerp(palette.soft, blend);
      dotMaterial.color.lerp(palette.secondary, blend);
      tip.material.color.lerp(palette.soft, blend);
      stem.material.color.lerp(palette.accent, blend);
      ring.material.color.lerp(palette.accent, blend);
      pulse.material.color.lerp(palette.soft, blend);
      flightArc.line.material.uniforms.ink.value.lerp(palette.accent, blend);
      flightArc.line.material.uniforms.headInk.value.lerp(palette.soft, blend);
      element.dataset.globeTheme = key;
    };
    paintTheme(live.current.teamTheme, 1);
    let width = 1, height = 1, stageWidth = 1;
    const resize = () => {
      width = element.clientWidth; height = element.clientHeight;
      stageWidth = element.parentElement.clientWidth;
      if (!width || !height) return;
      renderer.setSize(width, height); camera.aspect = width / height;
      // Fit the complete default sphere on portrait / short landscape viewports.
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(21)) / Math.min(1, camera.aspect)));
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element); resize();
    let lastFlight = null, flight = null, frame, startPointer = null, previousCircuit = selected;
    const beginManual = () => { flight = null; live.current.onManual(); };
    controls.addEventListener("start", beginManual);
    const raycaster = new THREE.Raycaster();
    const down = e => { startPointer = [e.clientX, e.clientY]; };
    const up = e => {
      if (!startPointer || Math.hypot(e.clientX - startPointer[0], e.clientY - startPointer[1]) > 5) return;
      const rect = element.getBoundingClientRect();
      raycaster.setFromCamera(new THREE.Vector2((e.clientX - rect.left) / width * 2 - 1, -(e.clientY - rect.top) / height * 2 + 1), camera);
      const hit = raycaster.intersectObjects([globe, ...pins.filter(pin => pin.visible)])[0];
      if (hit?.object.userData.id) live.current.onSelect(hit.object.userData.id);
    };
    renderer.domElement.addEventListener("pointerdown", down);
    renderer.domElement.addEventListener("pointerup", up);
    const keydown = e => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-", "Home"].includes(e.key)) return;
      e.preventDefault(); e.stopPropagation(); beginManual();
      if (e.key === "Home") { lastFlight = null; return; }
      if (["+", "=", "-"].includes(e.key)) camera.position.setLength(THREE.MathUtils.clamp(camera.position.length() * (e.key === "-" ? 1.12 : .88), controls.minDistance, controls.maxDistance));
      else { const spherical = new THREE.Spherical().setFromVector3(camera.position); spherical.theta += e.key === "ArrowLeft" ? -.16 : e.key === "ArrowRight" ? .16 : 0; spherical.phi = THREE.MathUtils.clamp(spherical.phi + (e.key === "ArrowUp" ? -.13 : e.key === "ArrowDown" ? .13 : 0), .05, Math.PI - .05); camera.position.setFromSpherical(spherical); }
      controls.update();
    };
    element.addEventListener("keydown", keydown);
    const doubleClick = () => { lastFlight = null; live.current.onManual(); };
    element.addEventListener("dblclick", doubleClick);
    const preventWheel = e => e.preventDefault();
    element.addEventListener("wheel", preventWheel, { passive: false });
    apiRef.current = { zoom: factor => { beginManual(); camera.position.setLength(THREE.MathUtils.clamp(camera.position.length() * factor, controls.minDistance, controls.maxDistance)); controls.update(); }, reset: doubleClick };
    const contextLost = e => { e.preventDefault(); setFailed(true); };
    renderer.domElement.addEventListener("webglcontextlost", contextLost);
    let previousTime = 0;
    const animate = now => {
      frame = requestAnimationFrame(animate);
      const current = live.current;
      if (!current.isActive || document.hidden) return;
      const delta = Math.min((now - previousTime) / 1000, .05); previousTime = now;
      paintTheme(current.teamTheme, reduced.matches ? 1 : 1 - Math.exp(-delta * 9));
      if (lastFlight !== current.flightKey) {
        lastFlight = current.flightKey;
        if (previousCircuit.id !== current.selected.id) flightArc.set(previousCircuit,current.selected,now);
        previousCircuit = current.selected;
        const destination = locationVector(current.selected.lat, current.selected.lng);
        const from = camera.position.clone().normalize();
        flight = { start: now, from, rotation: new THREE.Quaternion().setFromUnitVectors(from, destination), distance: camera.position.length() };
        globe.material.uniforms.venue.value.copy(destination);
        beacon.position.copy(destination.clone().multiplyScalar(1.008));
        beacon.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), destination);
        pins.forEach(p => { p.scale.setScalar(p.userData.id === current.selected.id ? 1.5 : 1); });
      }
      if (flight) {
        controls.autoRotate = false;
        const t = reduced.matches ? 1 : Math.min((now - flight.start) / 1300, 1);
        const ease = t * t * (3 - 2 * t);
        const rotation = new THREE.Quaternion().slerp(flight.rotation, ease);
        camera.position.copy(flight.from).applyQuaternion(rotation).multiplyScalar(THREE.MathUtils.lerp(flight.distance, defaultDistance, ease));
        controls.update();
        if (t === 1) flight = null;
      } else { controls.autoRotate = current.autoRotate && !reduced.matches; controls.update(delta); }
      const normal = globe.material.uniforms.venue.value;
      const projected = normal.clone().multiplyScalar(1.025).project(camera);
      const visible = normal.dot(camera.position.clone().normalize()) > 1 / camera.position.length() + .025 && Math.abs(projected.x) < .95 && Math.abs(projected.y) < .95;
      const x = (projected.x + 1) / 2 * width, y = (-projected.y + 1) / 2 * height;
      const compactCard = window.innerWidth <= 1200;
      const globeDiameter = height / (Math.sqrt(camera.position.lengthSq() - 1) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      element.parentElement.style.setProperty("--globe-diameter", `${globeDiameter}px`);
      element.parentElement.style.setProperty("--globe-center", `${width / 2}px`);
      element.parentElement.dataset.zoomed = String(globeDiameter > Math.min(width,height) * .96);
      const visiblePins = spaceCircuitPins(pins, camera, width, height, current.selected.id);
      element.dataset.globeDiameter = globeDiameter.toFixed(1);
      element.dataset.visibleMarkers = String(visiblePins.length);
      element.dataset.markerPositions = JSON.stringify(visiblePins);
      if (pinRef.current) { pinRef.current.style.display = visible ? "block" : "none"; if (visible) pinRef.current.style.transform = `translate(${x}px,${y}px)`; }
      if (cardRef.current && !compactCard) {
        const cardWidth = cardRef.current.offsetWidth, cardHeight = cardRef.current.offsetHeight;
        const outsideGlobe = width / 2 + globeDiameter / 2 + 32;
        const cardX = THREE.MathUtils.clamp(Math.max(x + 50, outsideGlobe), 12, stageWidth - cardWidth - 12);
        const cardY = THREE.MathUtils.clamp(y - cardHeight / 2, 12, Math.max(12, height - cardHeight - 12));
        cardRef.current.style.transform = `translate(${cardX}px,${cardY}px)`;
        cardRef.current.style.opacity = visible ? "1" : "0";
        cardRef.current.style.pointerEvents = visible ? "auto" : "none";
        if (connectorRef.current) { connectorRef.current.setAttribute("d", `M ${x} ${y} L ${cardX - 18} ${cardY + cardHeight * .7} L ${cardX} ${cardY + cardHeight * .7}`); connectorRef.current.style.opacity = visible ? "1" : "0"; }
      }
      element.dataset.flying = flight ? "true" : "false";
      element.dataset.rotation = camera.position.toArray().map(v => v.toFixed(3)).join(",");
      element.dataset.selected = current.selected.id;
      element.dataset.pinVisible = String(visible);
      const pulseProgress = reduced.matches ? .3 : (now % 2500) / 2500;
      pulse.scale.setScalar(1 + pulseProgress * 1.4);
      pulse.material.opacity = (1 - pulseProgress) * .45;
      flightArc.update(now,reduced.matches);
      const uniforms = globe.material.uniforms;
      uniforms.phase.value = reduced.matches ? 0 : now * .00016;
      uniforms.pulse.value = reduced.matches ? 0 : pulseProgress;
      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame); observer.disconnect(); controls.dispose();
      element.removeEventListener("keydown", keydown); element.removeEventListener("dblclick", doubleClick); element.removeEventListener("wheel", preventWheel);
      renderer.domElement.removeEventListener("pointerdown", down); renderer.domElement.removeEventListener("pointerup", up); renderer.domElement.removeEventListener("webglcontextlost", contextLost);
      const geometries = new Set(), materials = new Set();
      scene.traverse(o => { if (o.geometry) geometries.add(o.geometry); if (o.material) materials.add(o.material); });
      geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose());
      terrainTexture.dispose();
      renderer.dispose(); renderer.domElement.remove(); apiRef.current = null;
    };
    // Live selection/controls are read through a ref to avoid recreating the GPU scene.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countries, coastlines, terrain, circuits]);
  return <div className="wc-globe" ref={host} role="application" aria-label="Interactive 3D circuit globe. Drag to rotate, scroll to zoom, or use arrow keys. Home resets the view." tabIndex={0} data-testid="world-globe-interaction" data-spatial-interactive data-lenis-prevent>
    {failed && <p className="wc-webgl-error" data-testid="globe-unavailable" role="alert">3D rendering is unavailable in this browser. You can still explore every circuit using the flags.</p>}
  </div>;
};