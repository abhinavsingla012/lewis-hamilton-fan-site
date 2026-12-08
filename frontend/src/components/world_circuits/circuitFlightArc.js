import * as THREE from "three";
import { locationVector } from "./globeGeometry";

/** A transient visual connection between the two selected circuits, not a travel route. */
export const createCircuitFlightArc = () => {
  const points = Array.from({ length: 97 }, () => new THREE.Vector3());
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const order = new Float32Array(97).map((_, i) => i / 96);
  geometry.setAttribute("progress", new THREE.BufferAttribute(order, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { reveal: { value: 0 }, fade: { value: 0 }, ink: { value: new THREE.Color("#288b9b") }, headInk: { value: new THREE.Color("#e4af4b") } },
    vertexShader: "attribute float progress; varying float along; void main(){along=progress;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform float reveal,fade; uniform vec3 ink,headInk; varying float along; void main(){float drawn=1.-smoothstep(reveal-.015,reveal,along);float head=exp(-abs(along-reveal)*70.);gl_FragColor=vec4(mix(ink,headInk,head),drawn*fade*.5);\n#include <colorspace_fragment>\n}",
  });
  const line = new THREE.Line(geometry, material);
  line.frustumCulled = false;
  line.name = "circuit-selection-arc";
  let started = 0;
  return {
    line,
    set: (from, to, now) => {
      const a = locationVector(from.lat, from.lng), b = locationVector(to.lat, to.lng);
      const rotation = new THREE.Quaternion().setFromUnitVectors(a, b);
      const height = Math.min(.24, a.angleTo(b) * .13);
      for (let i = 0; i <= 96; i++) {
        const t = i / 96;
        points[i].copy(a).applyQuaternion(new THREE.Quaternion().slerp(rotation,t)).multiplyScalar(1.015 + Math.sin(t*Math.PI)*height);
        geometry.attributes.position.setXYZ(i,points[i].x,points[i].y,points[i].z);
      }
      geometry.attributes.position.needsUpdate = true;
      started = now;
    },
    update: (now, reduced) => {
      const elapsed = (now-started)/1000;
      material.uniforms.reveal.value = Math.min(elapsed/1.3,1);
      material.uniforms.fade.value = reduced || !started ? 0 : Math.max(0,1-Math.max(0,elapsed-1.5)/1.7);
    },
  };
};