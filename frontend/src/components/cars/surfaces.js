import * as T from "three";

// A small repeatable twill. Mipmaps average the individual strands at distance.
export function carbonFibre() {
  const data = new Uint8Array(128 * 128 * 4);
  for (let y=0;y<128;y++) for (let x=0;x<128;x++) {
    const u = x/16, v = y/16;
    const warp = (Math.floor(u)+Math.floor(v))%4 < 2;
    const across = warp ? u : v;
    const along = warp ? v : u;
    const sheen = Math.sin(Math.PI*(across%1)) * (.72+.28*Math.cos(along*Math.PI));
    const tone = 15 + (warp ? 16 : 9)*sheen + 2*Math.cos(across*44);
    data.set([tone,tone+1,tone+3,255],(y*128+x)*4);
  }
  const weave = new T.DataTexture(data,128,128);
  weave.wrapS = weave.wrapT = T.RepeatWrapping;
  weave.colorSpace = T.SRGBColorSpace;
  weave.generateMipmaps = true;
  weave.minFilter = T.LinearMipmapLinearFilter;
  weave.magFilter = T.LinearFilter;
  weave.anisotropy = 4;
  weave.needsUpdate = true;
  return new T.MeshPhysicalMaterial({
    map: weave, roughness: .65, metalness: .08, side: T.DoubleSide,
    specularIntensity: .34, envMapIntensity: .36,
  });
}

// Object-space projections keep the weave scale consistent across differently
// sized boxes, hand-built wing surfaces and suspension links.
export function mapFibre(geometry) {
  const { position,normal } = geometry.attributes;
  const uv = [];
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
    const nx=Math.abs(normal.getX(i)), ny=Math.abs(normal.getY(i)), nz=Math.abs(normal.getZ(i));
    const u=nx>ny && nx>nz ? z : x;
    const v=ny>nx && ny>nz ? z : y;
    uv.push((u+v)*12,(u-v)*12);
  }
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
}

export function racingRubber(wet) {
  // A tyre has a satin shoulder and a scrubbed contact band. Use the same
  // abrasion pattern for albedo and bump at different strengths.
  const image = new Uint8Array(512*256*4);
  let seed = 44;
  function noise() {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296-.5;
  }
  for (let y=0;y<256;y++) {
    const streak = 12*noise()+3*Math.sin(y*.37);
    for(let x=0;x<512;x++) {
      const abrasion = 1-T.MathUtils.smoothstep(Math.abs(y-128),68,105);
      const dust = noise()*19 + abrasion*(streak + 4*Math.sin(x*.08+y*5));
      // Alternating drainage blocks on the blue-banded Suzuka wet tyre.
      const channel = (x+Math.abs(y-128)*.69+(y<128 ? 9 : 0))%16;
      const value = wet && channel<3 && abrasion>.4 ? 9 : 40+dust*1.32;
      image.set([value,value+1,value+3,255],4*(y*512+x));
    }
  }
  const tread = new T.DataTexture(image,512,256);
  tread.wrapS = T.RepeatWrapping;
  tread.repeat.x = 3;
  tread.generateMipmaps = true;
  tread.minFilter = T.LinearMipmapLinearFilter;
  tread.magFilter = T.LinearFilter;
  tread.colorSpace = T.SRGBColorSpace;
  tread.anisotropy = 4;
  tread.needsUpdate = true;
  return new T.MeshStandardMaterial({map:tread, bumpMap:tread, bumpScale:.012,
    roughness:.78, metalness:0, envMapIntensity:.58});
}
