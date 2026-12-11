import { useEffect, useRef } from "react";


// Centre and radii in photograph coordinates, then depth in units of figure height.
// Each pose has different shoulder, arm, leg and helmet placement.
const profiles = {
  ferrari: [
    [.36,.065,.16,.076,.058], [.39,.29,.31,.25,.105], [.13,.32,.095,.17,.044],
    [.68,.34,.09,.21,.05], [.30,.72,.14,.28,.065], [.57,.72,.12,.27,.052], [.81,.61,.195,.108,.095],
  ],
  mclaren: [
    [.42,.116,.09,.076,.055], [.43,.32,.23,.19,.09], [.19,.33,.09,.13,.042],
    [.62,.34,.075,.14,.042], [.35,.70,.085,.29,.054], [.55,.70,.085,.29,.054], [.20,.405,.135,.09,.108],
  ],
  mercedes: [
    [.41,.085,.19,.081,.065], [.45,.31,.3,.2,.1], [.12,.39,.08,.2,.04],
    [.78,.36,.08,.2,.046], [.34,.72,.15,.25,.06], [.59,.71,.12,.29,.069], [.81,.62,.19,.105,.098],
  ],
};

function sculpt(THREE, era, aspect) {
  const mesh = new THREE.PlaneGeometry(aspect, 1, 96, 192);
  const { position, uv } = mesh.attributes;
  for (let i = 0; i < position.count; i++) {
    let z = 0;
    for (const [x,y,w,h,depth] of profiles[era]) {
      const r2 = ((uv.getX(i)-x)/w)**2 + ((1-uv.getY(i)-y)/h)**2;
      z += depth * Math.exp(-1.45*r2);
    }
    position.setZ(i,z);
  }
  mesh.computeVertexNormals();
  return mesh;
}

// Render once at native photo resolution. The original image remains the accessible
// fallback during decoding or if a device cannot allocate a WebGL context.
export function HeroRelief({ era, src }) {
  const photo = useRef(null);
  const surface = useRef(null);
  useEffect(() => {
    const image = photo.current;
    const canvas = surface.current;
    let cancelled = false;
    let renderer;
    const restore = () => { image.style.opacity = ""; canvas.hidden = true; };
    canvas.addEventListener("webglcontextlost", restore);
    Promise.all([image.decode(), import("three")]).then(([, THREE]) => {
      if (cancelled || !canvas.getContext("webgl2", { alpha: true })) return;
      const aspect = image.naturalWidth / image.naturalHeight;
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true });
      renderer.setSize(image.naturalWidth, image.naturalHeight, false);
      const camera = new THREE.OrthographicCamera(-aspect/2, aspect/2, .5, -.5, .01, 3);
      camera.position.z = 1;
      const scene = new THREE.Scene();
      const texture = new THREE.Texture(image);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.needsUpdate = true;
      const geometry = sculpt(THREE, era, aspect);
      const material = new THREE.MeshPhongMaterial({
        map: texture, transparent: true, specular: 0x22252a, shininess: 32,
      });
      const key = new THREE.DirectionalLight(0xfff6ed, 2.25);
      key.position.set(-4,6,5);
      const edge = new THREE.DirectionalLight(0xc4e6ff, 3.4);
      edge.position.set(5,2,-1);
      scene.add(new THREE.Mesh(geometry,material),new THREE.AmbientLight(0xffffff,1.93),key,edge);
      renderer.render(scene,camera);
      geometry.dispose();
      material.dispose();
      texture.dispose();
      canvas.hidden = false;
      image.style.opacity = "0";
    }).catch(restore);
    return () => {
      cancelled = true;
      canvas.removeEventListener("webglcontextlost", restore);
      renderer?.dispose();
      renderer?.forceContextLoss();
    };
  }, [era,src]);
  return <>
    <img ref={photo} src={src} alt="Lewis Hamilton in race suit holding his helmet" className="hw-lewis" data-testid="hero-image" draggable="false" decoding="sync" />
    <canvas ref={surface} hidden className="hw-lewis" aria-hidden="true" data-relief={era} />
  </>;
}
