import * as T from "three";
import { models } from "./models";

// Webpack emits only the files that actually exist. No speculative network
// requests for missing cars, and the model parser loads only when needed.
const assets = require.context("./meshes", false, /\.glb$/i);
const paths = new Set(assets.keys());

export function chassisUrl(id) {
  const path = `./${id}.glb`;
  return paths.has(path) ? assets(path) : null;
}

export async function loadChassis(id, url, signal) {
  const [{ GLTFLoader }, { MeshoptDecoder }, response] = await Promise.all([
    import("three/examples/jsm/loaders/GLTFLoader.js"),
    import("three/examples/jsm/libs/meshopt_decoder.module.js"),
    fetch(url, {signal}),
  ]);
  if (!response.ok) throw new Error(`Model request failed: ${response.status}`);
  const bytes = await response.arrayBuffer();
  signal.throwIfAborted();
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(bytes, "");
  const group = new T.Group();
  group.add(scene);
  const bounds = new T.Box3().setFromObject(group,true);
  const size = bounds.getSize(new T.Vector3());
  group.rotation.y = models[id].yaw ?? (size.z > size.x ? -Math.PI/2 : 0);
  bounds.setFromObject(group,true);
  bounds.getSize(size);
  if (!(size.x > 0 && size.y > 0 && size.z > 0 && Number.isFinite(size.length()))) {
    throw new Error("No usable geometry in the chassis");
  }
  const scale = (models[id].axle*2 + 1.39)/size.x;
  group.scale.setScalar(scale);
  const centre = bounds.getCenter(new T.Vector3());
  group.position.set(-.12-centre.x*scale,-bounds.min.y*scale,-centre.z*scale);
  group.traverse(node => {
    if (node.isLight) node.visible = false;
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
    }
  });
  return group;
}
