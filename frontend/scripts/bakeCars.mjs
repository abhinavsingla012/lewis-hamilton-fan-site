// Run with Node 22.18+ after editing the chassis: node scripts/bakeCars.mjs
// Orthographic visibility integration for static car meshes. Each direction
// provides one depth buffer for both the body and the receiver on the floor.
import { writeFileSync } from "node:fs";
import * as T from "three";
import { buildCar } from "../src/components/cars/buildCar.js";
import { careerCars } from "../src/data/careerCars.js";

const resolution = 1024, samples = 160;
const depth = new Float32Array(resolution*resolution);

function rasterize(x,y,z,indices) {
  depth.fill(-Infinity);
  for(let i=0;i<indices.length;i+=3) {
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    const x0=x[a], y0=y[a], z0=z[a];
    const ax=x[b]-x0, ay=y[b]-y0, az=z[b]-z0;
    const bx=x[c]-x0, by=y[c]-y0, bz=z[c]-z0;
    const det=ax*by-ay*bx;
    if(Math.abs(det)<.0001) continue;
    const endX=Math.floor(Math.max(x0,x[b],x[c])), endY=Math.floor(Math.max(y0,y[b],y[c]));
    const startX=Math.ceil(Math.min(x0,x[b],x[c])), startY=Math.ceil(Math.min(y0,y[b],y[c]));
    for(let py=startY;py<=endY;py++) for(let px=startX;px<=endX;px++) {
      const u=((px-x0)*by-(py-y0)*bx)/det, v=((py-y0)*ax-(px-x0)*ay)/det;
      if(u>=0 && v>=0 && u+v<=1) {
        const k=py*resolution+px;
        depth[k]=Math.max(depth[k],z0+az*u+bz*v);
      }
    }
  }
}

function bake(car) {
  const root=buildCar(car,{panel:()=>({}),decal:()=>({transparent:true})});
  root.updateMatrixWorld();
  const coords=[], normals=[], triangles=[];
  for(const part of root.children) {
    if(part.material.transparent) continue;
    const geo=part.geometry.applyMatrix4(part.matrixWorld);
    const offset=coords.length/3;
    for(let i=0;i<(geo.index?.count ?? geo.attributes.position.count);i++)
      triangles.push(offset+(geo.index ? geo.index.getX(i) : i));
    for(const n of geo.attributes.position.array) coords.push(n);
    for(const n of geo.attributes.normal.array) normals.push(n);
  }
  const vertices=coords.length/3;
  for(let row=0;row<192;row++) for(let col=0;col<384;col++) {
    coords.push((col+.5)/60-3.2,0,1.6-(row+.5)/60);
    normals.push(0,1,0);
  }
  const count=coords.length/3;
  const [x,y,z,energy,weight]=Array.from({length:5},()=>new Float32Array(count));
  const indices=new Uint32Array(triangles);
  for(let s=0;s<samples;s++) {
    // Fibonacci sphere. Directions below the floor receive less bounce light.
    const angle=s*2.399963229728653, dy=1-(s+.5)*2/samples;
    const sn=Math.sin(angle), cs=Math.cos(angle), h=Math.sqrt(1-dy*dy);
    const dx=cs*h, dz=sn*h;
    for(let i=0;i<count;i++) {
      const a=coords[3*i], b=coords[3*i+1], c=coords[3*i+2];
      const along=cs*a+sn*c;
      x[i]=512+161*(cs*c-sn*a);
      y[i]=512+161*(h*b-dy*along);
      z[i]=h*along+dy*b;
    }
    rasterize(x,y,z,indices);
    for(let i=0;i<count;i++) {
      const cosine=dx*normals[3*i]+dy*normals[3*i+1]+dz*normals[3*i+2];
      if(cosine<=0) continue;
      const k=Math.round(y[i])*resolution+Math.round(x[i]);
      const bias=i<vertices ? .0045/Math.max(.16,cosine) : .0003;
      const blocked=depth[k]-z[i]>bias;
      weight[i]+=cosine;
      if(!blocked) energy[i]+=cosine*(dy<0 ? .35 : 1);
    }
  }
  const bytes=new Uint8Array(count);
  for(let i=0;i<count;i++) {
    const exposure=energy[i]/(weight[i]||1);
    bytes[i]=Math.round(255*(i<vertices ? .155+.845*exposure : exposure));
  }
  writeFileSync(new URL(`../public/images/cars/lighting/${car.id}.bin`,import.meta.url),bytes);
  console.log(car.id,vertices);
}
for(const car of careerCars) if(process.argv.length===2 || process.argv.includes(car.id)) bake(car);
