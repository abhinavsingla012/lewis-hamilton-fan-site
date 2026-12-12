import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export function turned(profile, segments = 80) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
}

function bead(radius, y, thickness) {
  return new THREE.TorusGeometry(radius, thickness, 8, 64).rotateX(Math.PI / 2).translate(0, y, 0);
}

// The chase lines twist up the bowl, fading out into the smooth rolled lip.
export function trophyGeometry({ year, wins, poles, points }) {
  const seed = (year * 17 % 23) / 23;
  const flare = .37 + poles * .024;
  const waist = .105 + seed * .065;
  const profile = [
    [0,0],[.42,0],[.44,.025],[.44,.06],[.42,.08],[.39,.09],
    [.38,.18],[.37,.2],[.31,.21],[.29,.24],[.27,.26],[.21,.29],
    [.16,.34],[.135,.39],[.135,.67],[.16,.71],[.16,.735],[waist,.76],
  ];
  const start = profile.length;
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const curve = t ** (2.6 - seed * 2.1);
    const radius = waist + (flare - waist) * (.88 * curve + .12 * t ** 10);
    profile.push([radius, .77 + 1.44 * t]);
  }
  profile.push([flare+.02,2.23],[flare+.02,2.255],[flare,2.27],[flare-.025,2.25],
    ...profile.slice(start, -1).reverse().map(([r,y]) => [r*.91,y]), [0,.77]);
  const ribs = 10 + year % 7;
  const segments = 8 * ribs;
  const body = turned(profile, segments);
  const pos = body.attributes.position;
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j <= 32; j++) {
      const t = j / 32;
      const index = i * profile.length + start + j;
      const phase = i / segments * Math.PI * 2 + t * (seed - .5) * 2.7;
      const k = 1 + .052 * Math.sin(t * Math.PI) * Math.cos(phase * ribs);
      pos.setXYZ(index, pos.getX(index) * k, pos.getY(index), pos.getZ(index) * k);
    }
  }
  body.computeVertexNormals();
  const parts = [body, bead(.388,.12,.012), bead(.387,.155,.01), bead(.275,.254,.015),
    bead(.153,.715,.017), bead(flare+.012,2.245,.018)];
  for (let i = 0; i < wins; i++) parts.push(bead(.137,.41 + i*.024,.009));
  // Twin swept handles, with a second fine inner rail on alternate seasons.
  for (const side of [-1, 1]) {
    for (const inset of year % 2 ? [0,.07] : [0]) {
      const path = new THREE.CatmullRomCurve3([
        [.095,.79],[.28,1.03],[.62-inset,1.32+seed*.28],[.84-inset,1.84+seed*.24],
        [.78+seed*.15-inset,2.15+seed*.39-inset],[.69,2.17+seed*.27-inset],[flare-.105,2.14],
      ].map(([x,y]) => new THREE.Vector3(x*side,y,0)));
      parts.push(new THREE.TubeGeometry(path, 48, inset ? .014 : .036, 10));
    }
  }
  const geometry = mergeGeometries(parts);
  parts.forEach(part => part.dispose());
  return geometry.scale(1, .91 + points / 2000, 1);
}

// Each cup carries its own grazing light without seven additional scene lights.
export function championshipGold(accent, envMap) {
  const gold = new THREE.MeshStandardMaterial({ envMap, color: "#ffb84a", metalness: .97, roughness: .165 });
  gold.userData.rim = new THREE.Color(accent);
  gold.onBeforeCompile = shader => {
    shader.uniforms.rim = { value: gold.userData.rim };
    shader.fragmentShader = "uniform vec3 rim;\n" + shader.fragmentShader.replace("#include <opaque_fragment>", `
      float edge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
      outgoingLight += rim * edge * smoothstep(-0.3, 0.8, normal.x) * envMapIntensity;
      #include <opaque_fragment>`);
  };
  return gold;
}

// HDR strip lights and soft boxes. Three prefilters the equirectangular map
// through its PMREM cache when used as the material environment.
export function studio() {
  const w = 512, h = 256;
  const pixels = new Float32Array(w * h * 4);
  const boxes = [
    [.06,.03,.18,6], [.19,.1,.08,2], [.36,.016,.24,13],
    [.51,.055,.13,4], [.635,.025,.19,8], [.8,.012,.14,5], [.94,.02,.18,9],
  ];
  for (let y = 0; y < h; y++) {
    const v = y / h;
    const ceiling = 4 * Math.exp(-(((v - .8) * 16) ** 2));
    const floor = .6 * Math.exp(-(((v - .32) * 22) ** 2));
    for (let x = 0; x < w; x++) {
      let light = .045 + ceiling + floor;
      for (const [u, width, height, power] of boxes) {
        const dx = Math.abs(x / w - u) / width;
        if (dx < 1) light += power * (1 - dx ** 3) * Math.max(0, 1 - ((v - .56) / height) ** 4);
      }
      pixels.set([light, light, light, 1], (y * w + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(pixels, w, h, THREE.RGBAFormat, THREE.FloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.needsUpdate = true;
  return texture;
}

export function engraving(label) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.font = "bold 104px Georgia, serif";
  ctx.textAlign = "center";
  ctx.letterSpacing = "10px";
  ctx.fillStyle = "#000";
  ctx.fillText(label, 256, 96);
  ctx.fillStyle = "#ffe2a2";
  ctx.fillText(label, 256, 100);
  const plate = new THREE.CanvasTexture(canvas);
  plate.colorSpace = THREE.SRGBColorSpace;
  return plate;
}
