import { useEffect, useRef } from "react";
import { portraitMaterial, sculpt } from "./portraitSurface";

// The portrait is static. Redraw only when the studio light changes, and
// retain the accessible image if the GPU is unavailable or the context is lost.
export function HeroRelief({ era, src, lightX, lightY }) {
  const photo = useRef(null);
  const surface = useRef(null);
  useEffect(() => {
    const image = photo.current;
    const canvas = surface.current;
    let cancelled = false;
    let renderer, release, frame;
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
      const material = portraitMaterial(THREE, era, texture);
      scene.add(new THREE.Mesh(geometry, material));
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
      const draw = () => {
        frame = undefined;
        if (cancelled || renderer.getContext().isContextLost()) return;
        const offset = material.uniforms.sourceOffset.value;
        if (reduced.matches) offset.set(0, 0);
        else offset.set(lightX.get(), lightY.get());
        renderer.render(scene, camera);
      };
      const schedule = () => {
        if (frame === undefined && !reduced.matches) frame = requestAnimationFrame(draw);
      };
      const offX = lightX.on("change", schedule);
      const offY = lightY.on("change", schedule);
      reduced.addEventListener("change", draw);
      release = () => {
        offX();
        offY();
        reduced.removeEventListener("change", draw);
        geometry.dispose();
        material.dispose();
        texture.dispose();
      };
      draw();
      canvas.hidden = false;
      image.style.opacity = "0";
    }).catch(restore);
    return () => {
      cancelled = true;
      canvas.removeEventListener("webglcontextlost", restore);
      cancelAnimationFrame(frame);
      release?.();
      renderer?.dispose();
      renderer?.forceContextLoss();
    };
  }, [era, src, lightX, lightY]);
  return <>
    <img ref={photo} src={src} alt="Lewis Hamilton in race suit holding his helmet" className="hw-lewis" data-testid="hero-image" draggable="false" decoding="sync" />
    <canvas ref={surface} hidden className="hw-lewis" aria-hidden="true" data-relief={era} />
  </>;
}
