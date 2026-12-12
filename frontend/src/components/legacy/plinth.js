import * as THREE from "three";

export function turned(profile, segments = 80) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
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
