/* eslint-disable react/no-unknown-property -- react-three-fiber scene graph props */
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const buildSilverMatcap = () => buildMatcap([
  [0, "#ffffff"], [0.22, "#e6e9ee"], [0.5, "#a7abb4"], [0.75, "#585d66"], [1, "#202329"],
], "rgba(255,255,255,.95)");

/* Real F1 championship trophy: silver trumpet, gold spiral, checkered collar */
const BODY_WALL = [[0.40, 0.135], [0.46, 0.145], [0.55, 0.155], [0.72, 0.17], [0.90, 0.19], [1.08, 0.215], [1.24, 0.25], [1.38, 0.30], [1.46, 0.34], [1.55, 0.40], [1.65, 0.47]];
const bodyRadiusAt = (y) => {
  for (let i = 1; i < BODY_WALL.length; i += 1) {
    if (y <= BODY_WALL[i][0]) {
      const [y0, r0] = BODY_WALL[i - 1];
      const [y1, r1] = BODY_WALL[i];
      return r0 + (r1 - r0) * ((y - y0) / (y1 - y0));
    }
  }
  return BODY_WALL.at(-1)[1];
};

class TrophySpiral extends THREE.Curve {
  getPoint(t, target = new THREE.Vector3()) {
    const y = 0.52 + t * 0.96;
    const r = bodyRadiusAt(y) + 0.02;
    const angle = t * Math.PI * 16;
    return target.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
  }
}

const buildTrophyParts = () => {
  const profile = [
    [0.001, 0], [0.40, 0], [0.415, 0.025], [0.40, 0.05], [0.30, 0.09], [0.205, 0.14],
    [0.15, 0.20], [0.125, 0.27], [0.12, 0.33], [0.135, 0.40], [0.145, 0.46],
    [0.155, 0.55], [0.17, 0.72], [0.19, 0.90], [0.215, 1.08], [0.25, 1.24],
    [0.30, 1.38], [0.38, 1.52], [0.47, 1.66], [0.555, 1.77], [0.575, 1.805],
    [0.55, 1.815], [0.51, 1.77], [0.45, 1.68], [0.40, 1.60],
    [0.325, 1.52], [0.255, 1.38], [0.197, 1.24], [0.15, 1.05], [0.001, 1.02],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return {
    body: new THREE.LatheGeometry(profile, 112),
    // Turned gold mouldings share a single mesh across the seven cups.
    trim: new THREE.LatheGeometry([
      [.4,.012],[.418,.018],[.418,.032],[.403,.041],[.39,.032],
      [.184,.136],[.212,.137],[.212,.148],[.19,.156],[.14,.16],
      [.1,.46],[.146,.46],[.158,.466],[.156,.479],[.135,.485],[.12,1.14],
      [.26,1.38],[.355,1.54],[.417,1.56],[.421,1.57],[.398,1.58],
    ].map(([x,y]) => new THREE.Vector2(x,y)), 96),
    spiral: new THREE.TubeGeometry(new TrophySpiral(), 420, 0.016, 8),
    band: new THREE.CylinderGeometry(0.155, 0.178, 0.13, 40),
    rim: new THREE.TorusGeometry(0.555, 0.013, 10, 64),
    emblemRing: new THREE.TorusGeometry(0.05, 0.015, 10, 32),
    emblemCore: new THREE.CircleGeometry(0.038, 24),
  };
};

const buildBrushedTexture = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i += 1) {
    const x = Math.random() * 256;
    const shade = Math.random();
    ctx.fillStyle = shade > 0.5 ? `rgba(120,128,142,${0.04 + Math.random() * 0.09})` : `rgba(255,255,255,${0.05 + Math.random() * 0.08})`;
    ctx.fillRect(x, 0, 0.6 + Math.random() * 1.4, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 1);
  return texture;
};

const buildCheckerTexture = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 360;
  canvas.height = 48;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0c0b09";
  ctx.fillRect(0, 0, 360, 48);
  ctx.fillStyle = "#e3b64f";
  ctx.fillRect(0, 0, 360, 4);
  ctx.fillRect(0, 44, 360, 4);
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 30; col += 1) {
      if ((row + col) % 2 === 0) ctx.fillRect(col * 12, 8 + row * 16, 12, 16);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(3, 1);
  return texture;
};

const buildMatcap = (stops, highlight) => {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const base = ctx.createRadialGradient(100, 88, 8, 128, 128, 168);
  stops.forEach(([offset, color]) => base.addColorStop(offset, color));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  const spot = ctx.createRadialGradient(88, 74, 2, 88, 74, 46);
  spot.addColorStop(0, highlight);
  spot.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, 256, 256);
  const rim = ctx.createRadialGradient(196, 196, 4, 196, 196, 92);
  rim.addColorStop(0, "rgba(255,176,84,.32)");
  rim.addColorStop(1, "rgba(255,176,84,0)");
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

const buildGoldMatcap = () => buildMatcap([
  [0, "#fff3cd"], [0.22, "#f6cd62"], [0.48, "#c8922f"], [0.72, "#7a5518"], [1, "#33230a"],
], "rgba(255,252,236,.95)");

// Share geometry and textures across all seven titles. Only the material
// colours change independently as the visitor moves between championships.
export function buildChampionshipTrophy() {
  const parts = buildTrophyParts();
  const silverMatcap = buildSilverMatcap();
  const goldMatcap = buildGoldMatcap();
  const brushedMap = buildBrushedTexture();
  const checkerMap = buildCheckerTexture();
  const emblemCore = new THREE.MeshBasicMaterial({ color: "#14161c" });
  return {
    parts, silverMatcap, goldMatcap, brushedMap, checkerMap, emblemCore,
    dispose() {
      Object.values(parts).forEach(geometry => geometry.dispose());
      silverMatcap.dispose();
      goldMatcap.dispose();
      brushedMap.dispose();
      checkerMap.dispose();
      emblemCore.dispose();
    },
  };
}

const brightSilver = new THREE.Color("#eff0f3");
const dimSilver = new THREE.Color("#575b63");
const brightGold = new THREE.Color("#ffffff");
const dimGold = new THREE.Color("#6f6146");

export function ChampionshipTrophy({ model, bright, reduced }) {
  const { parts, silverMatcap, goldMatcap, brushedMap, checkerMap, emblemCore } = model;
  const silver = useMemo(() => new THREE.MeshMatcapMaterial({
    matcap: silverMatcap, map: brushedMap, color: "#dfe1e6",
  }), [silverMatcap, brushedMap]);
  const gold = useMemo(() => new THREE.MeshMatcapMaterial({ matcap: goldMatcap, color: "#ffffff" }), [goldMatcap]);
  const band = useMemo(() => new THREE.MeshBasicMaterial({ map: checkerMap, color: "#ffffff" }), [checkerMap]);
  useEffect(() => () => {
    silver.dispose();
    gold.dispose();
    band.dispose();
  }, [silver, gold, band]);

  useFrame((_, delta) => {
    const blend = reduced ? 1 : Math.min(1, 4 * delta);
    silver.color.lerp(bright ? brightSilver : dimSilver, blend);
    gold.color.lerp(bright ? brightGold : dimGold, blend);
    band.color.copy(silver.color);
  });

  return <>
    <mesh geometry={parts.body} material={silver} />
    <mesh geometry={parts.trim} material={gold} />
    <mesh geometry={parts.spiral} material={gold} />
    <mesh geometry={parts.band} material={band} position={[0, 0.4, 0]} />
    <mesh geometry={parts.rim} material={gold} position={[0, 1.8, 0]} rotation-x={-Math.PI / 2} />
    <group position={[0, 1.6, 0.455]} rotation-x={-0.34}>
      <mesh geometry={parts.emblemRing} material={gold} />
      <mesh geometry={parts.emblemCore} material={emblemCore} position={[0, 0, -0.004]} />
    </group>
  </>;
}
