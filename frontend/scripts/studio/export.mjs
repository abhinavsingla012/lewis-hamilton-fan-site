// Run from frontend with Node 22+, see CAR_REFERENCES.md.
import { createRequire } from "node:module";
import { mkdirSync,writeFileSync } from "node:fs";
import { resolve } from "node:path";
import * as T from "three";
import { careerCars } from "../../src/data/careerCars.js";
import { buildCar } from "../../src/components/cars/buildCar.js";
import { carAngle,homeDistance,frameCar,studioAspect } from "../../src/components/cars/studioCamera.js";

const { createCanvas,Path2D,ImageData } = createRequire(import.meta.url)("@napi-rs/canvas");
globalThis.Path2D = Path2D;
globalThis.document = { createElement: () => createCanvas(1,1) };

const [folder,...ids]=process.argv.slice(2);
if(!folder) throw Error("Specify an intermediate output folder");
for(const car of careerCars.filter(c=>!ids.length || ids.includes(c.id))) {
  const dir=resolve(folder,car.id);
  mkdirSync(dir,{recursive:true});
  const root=buildCar(car);
  root.updateMatrixWorld();
  const samples=[],materials=[],parts=[],indices=new Map();
  const pack = a => Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString("base64");
  for(const mesh of root.children) {
    if(mesh.name==="fallback-shadow") continue;
    const {geometry:g,material:m}=mesh;
    if(!indices.has(m)) {
      const id=materials.length;
      indices.set(m,id);
      const mat={color:m.color.toArray(),metal:m.metalness??0,rough:m.roughness??.61,
        coat:m.clearcoat??0,decal:m.transparent};
      if(m.map) {
        let image=m.map.image;
        if(m.map.isDataTexture) {
          const {width,height,data}=image;
          image=createCanvas(width,height);
          image.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data),width,height),0,0);
          mat.fabric=m.bumpMap ? "rubber" : "carbon";
        }
        mat.texture=id+".png";
        writeFileSync(resolve(dir,mat.texture),image.toBuffer("image/png"));
      }
      materials.push(mat);
    }
    if(!m.transparent) {
      g.computeBoundingBox();
      const {min,max}=g.boundingBox;
      for(let i=0;i<8;i++) samples.push(new T.Vector3(i&1?max.x:min.x,i&2?max.y:min.y,
        i&4?max.z:min.z).applyMatrix4(mesh.matrixWorld));
    }
    g.applyMatrix4(mesh.matrixWorld);
    const {position,normal,uv,color}=g.attributes;
    if(m.map?.isDataTexture) for(let i=0;i<uv.count;i++)
      uv.setXY(i,uv.getX(i)*m.map.repeat.x,1-uv.getY(i));
    parts.push({material:indices.get(m),verts:pack(position.array),normals:pack(normal.array),
      uv:uv && pack(uv.array),color:color && pack(color.array),faces:g.index && pack(new Uint32Array(g.index.array))});
  }
  const camera=new T.PerspectiveCamera();
  const target=new T.Vector3(-.12,.45,0);
  camera.position.copy(target).add(new T.Vector3(...carAngle).setLength(homeDistance));
  camera.lookAt(target);
  camera.updateMatrixWorld();
  const frame=frameCar(samples,camera.matrixWorldInverse,homeDistance,studioAspect,new T.Vector3());
  writeFileSync(resolve(dir,"scene.json"),JSON.stringify({parts,materials,year:car.year,
    camera:{...frame,aspect:studioAspect,eye:camera.position.toArray(),target:target.toArray()}}));
  console.log(car.id,parts.length);
}
