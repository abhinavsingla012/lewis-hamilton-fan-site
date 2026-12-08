import * as THREE from "three";

export const locationVector = (lat, lng, radius = 1) => {
  const phi = THREE.MathUtils.degToRad(lat);
  const theta = THREE.MathUtils.degToRad(lng);
  return new THREE.Vector3(radius * Math.cos(phi) * Math.sin(theta), radius * Math.sin(phi), radius * Math.cos(phi) * Math.cos(theta));
};

export const borderGeometry = geojson => {
  const points = [];
  const sharedEdges = new Set();
  for (const f of geojson.features) {
    const { type, coordinates } = f.geometry;
    const rings = type === "Polygon" || type === "MultiLineString" ? coordinates : type === "LineString" ? [coordinates] : type === "MultiPolygon" ? coordinates.flat() : [];
    for (const ring of rings) for (let i = 1; i < ring.length; i++) {
      const ends = [ring[i - 1].join(","), ring[i].join(",")].sort();
      const edge = ends.join("|");
      if (sharedEdges.has(edge)) continue;
      sharedEdges.add(edge);
      const a = locationVector(ring[i - 1][1], ring[i - 1][0], 1.003);
      const b = locationVector(ring[i][1], ring[i][0], 1.003);
      // Subdivide great-circle edges so coarse boundary vertices don't sink into the globe.
      const steps = Math.max(1, Math.ceil(a.angleTo(b) / .012));
      for (let j = 0; j < steps; j++) {
        points.push(...a.clone().lerp(b, j / steps).normalize().multiplyScalar(1.003).toArray(), ...a.clone().lerp(b, (j + 1) / steps).normalize().multiplyScalar(1.003).toArray());
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  return geometry;
};

export const gridGeometry = () => {
  const points = [];
  for (let lat = -45; lat <= 45; lat += 45) for (let lng = -180; lng < 180; lng += 2) points.push(locationVector(lat, lng, 1.001), locationVector(lat, lng + 2, 1.001));
  for (let lng = -180; lng < 180; lng += 45) for (let lat = -90; lat < 90; lat += 2) points.push(locationVector(lat, lng, 1.001), locationVector(lat + 2, lng, 1.001));
  return new THREE.BufferGeometry().setFromPoints(points);
};

/** Surface-facing intensity preserves thin borders without a bright, crowded far-side rim. */
export const borderMaterial = (coastline = false) => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { ink: { value: new THREE.Color(coastline ? "#4295a1" : "#83a3b0") }, alpha: { value: coastline ? .62 : .82 } },
  vertexShader: "varying float facing; void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normalize(position));facing=max(dot(n,normalize(-p.xyz)),0.);gl_Position=projectionMatrix*p;}",
  fragmentShader: "uniform vec3 ink; uniform float alpha; varying float facing; void main(){float visibility=smoothstep(.025,.38,facing);gl_FragColor=vec4(ink,alpha*visibility);\n#include <colorspace_fragment>\n}",
});

/** Greedy screen-space decluttering. The selected venue always has first priority. */
export const spaceCircuitPins = (pins, camera, width, height, selectedId) => {
  const accepted = [];
  const position = new THREE.Vector3();
  const direction = camera.position.clone().normalize();
  const spacing = width < 500 ? 21 : 25;
  const ordered = [...pins].sort((a, b) => Number(b.userData.id === selectedId) - Number(a.userData.id === selectedId));
  for (const pin of ordered) {
    const normal = pin.position.clone().normalize();
    const facing = normal.dot(direction);
    position.copy(pin.position).project(camera);
    const x = (position.x + 1) * width / 2, y = (1 - position.y) * height / 2;
    const visible = facing > 1 / camera.position.length() + .045 && x >= 0 && y >= 0 && x <= width && y <= height
      && accepted.every(point => Math.hypot(point.x - x, point.y - y) >= spacing);
    pin.visible = visible;
    if (visible) accepted.push({ x, y, id: pin.userData.id });
  }
  return accepted;
};