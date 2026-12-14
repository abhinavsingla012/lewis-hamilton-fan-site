import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

// Linear HDR softboxes. Long light sources trace the contours of the clear
// coat, with dark flags between the lights to give chrome a defined horizon.
export function studioLight(renderer,panorama) {
  const w = panorama?.image.width || 512, h = w/2;
  const source = panorama?.image.data;
  const linear = panorama?.type === T.HalfFloatType ? T.DataUtils.fromHalfFloat : Number;
  const pixels = new Float32Array(w*h*4);
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const u=x/w, v=y/h;
    const strip = (cx,cy,width,height) => Math.exp(-(((u-cx)/width)**8+((v-cy)/height)**4));
    // Broad ceiling diffusion, two long strip lights and a low bounce card.
    // Retain the photographed room at low intensity behind the studio rig.
    const ceiling = 1.2*strip(.5,.843,.58,.17);
    const key = 3.55*strip(.77,.696,.196,.066);
    const edge = 5.4*strip(.23,.639,.195,.036);
    const bounce = .75*strip(.5,.418,.59,.094);
    const wall = 1.28*strip(.49,.559,.097,.133);
    const light = .045+ceiling+key+edge+bounce+wall;
    const index=4*(y*w+x);
    const src=4*((h-1-y)*w+x);
    for(let c=0;c<3;c++) {
      const room = source ? .33*Math.min(4,linear(source[src+c])) : 0;
      pixels[index+c] = light+room+(c-1)*(.068*edge+.042*ceiling-.032*key);
    }
    pixels[index+3]=1;
  }
  const texture = new T.DataTexture(pixels,w,h,T.RGBAFormat,T.FloatType);
  texture.mapping = T.EquirectangularReflectionMapping;
  texture.needsUpdate = true;
  const generator = new T.PMREMGenerator(renderer);
  const env = generator.fromEquirectangular(texture);
  texture.dispose();
  generator.dispose();
  return env;
}

// The rough floor fades into the chapter background beyond the wheelbase.
export function studioFloor() {
  const floor = new Reflector(new T.PlaneGeometry(24,24), {
    textureWidth: 512, textureHeight: 256, multisample: 0,
    shader: {
      ...Reflector.ReflectorShader,
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 reflection;
        varying vec2 floorXY;
        varying vec2 screen;
        void main() {
          reflection = textureMatrix * vec4(position,1.);
          floorXY = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
          screen = gl_Position.xy;
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        varying vec4 reflection;
        varying vec2 floorXY;
        varying vec2 screen;
        void main() {
          vec2 edge = abs(screen * gl_FragCoord.w);
          float fade = 1.-smoothstep(.76,1.,max(edge.x,edge.y));
          vec2 uv = reflection.xy / reflection.w;
          vec2 p = floorXY;
          float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
          float radius = length(p*vec2(.29,.43));
          // Satin concrete. Break up and diffuse the reflected light in the
          // direction of the camera, with no hard rim around the display.
          vec3 mirror = vec3(0.);
          for(int i=0;i<9;i++) {
            float angle = 2.39996*float(i)+grain*3.14;
            vec2 d = vec2(cos(angle)*.004,sin(angle)*.019)*sqrt(float(i));
            mirror += min(texture2D(tDiffuse,uv+d).rgb,vec3(.85));
          }
          vec3 concrete = vec3(.114,.122,.136)*(.97+.08*grain);
          vec3 base = concrete * (1.-.78*smoothstep(.18,1.53,radius));
          gl_FragColor = vec4(base + mirror*.0029,
            fade*(1.-smoothstep(.84,1.76,radius)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }
  });
  floor.rotation.x = -Math.PI/2;
  floor.position.y = -.009;
  floor.material.transparent = true;
  floor.renderOrder = -2;
  return floor;
}

// scripts/bakeCars.mjs writes one visibility byte per opaque vertex, then
// the floor in local plane coordinates. Leave the soft shadows in place
// if an older cached file no longer matches this chassis.
export function prepareVisibility(root) {
  const parts = root.children.filter(part => !part.material.transparent);
  const w = 384, h = 192;
  const count = parts.reduce((n,part) => n+part.geometry.attributes.position.count,0);


  // A linear ramp on a second UV channel lets Three's physical materials
  // interpolate visibility without affecting paint, decals or direct light.
  const ramp = new T.DataTexture(new Uint8Array([0,255]),2,1,T.RedFormat);
  ramp.channel = 1;
  ramp.magFilter = ramp.minFilter = T.LinearFilter;
  ramp.needsUpdate = true;
  // Start fully lit so loading the bake never triggers a new shader compile.
  const channels = parts.map(({geometry,material}) => {
    const uv = new T.BufferAttribute(new Float32Array(2*geometry.attributes.position.count).fill(.75),2);
    geometry.setAttribute("uv1",uv);
    material.aoMap = ramp;
    return uv;
  });
  return bytes => {
    if (bytes.length !== count+w*h) return false;
    let offset = 0;
    for (const uv of channels) {
      for (let i=0;i<uv.count;i++) uv.setX(i,.25+.5*bytes[offset++]/255);
      uv.needsUpdate = true;
    }
    addContactShadow(root,bytes.subarray(count),w,h);
    return true;
  };
}

function addContactShadow(root,bytes,w,h) {
  const pixels = new Uint8Array(w*h*4);
  for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++) {
    const i=y*w+x;
    const fade=T.MathUtils.smoothstep(Math.min(x,w-1-x,y,h-1-y),0,18);
    let light=0;
    for(let j=i-w;j<=i+w;j+=w)
      light+=bytes[j-1]+2*bytes[j]+bytes[j+1];
    pixels[i*4+3]=Math.round(254*fade*(1-(light/(12*255))**3.25));
  }
  const map = new T.DataTexture(pixels,w,h);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  const contact = new T.Mesh(new T.PlaneGeometry(6.4,3.2),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  // The contact texture can extend beyond the viewport with a low camera.
  // Feather it independently so no black rectangle cuts into the backdrop.
  contact.material.onBeforeCompile = shader => {
    shader.vertexShader = "varying vec4 clipPosition;\n" + shader.vertexShader.replace(
      "#include <project_vertex>", "#include <project_vertex>\nclipPosition = gl_Position;");
    shader.fragmentShader = "varying vec4 clipPosition;\n" + shader.fragmentShader.replace(
      "#include <map_fragment>", `#include <map_fragment>
        vec2 edge = abs(clipPosition.xy / clipPosition.w);
        diffuseColor.a *= 1. - smoothstep(.92,1.,max(edge.x,edge.y));`);
  };
  contact.rotation.x = -Math.PI/2;
  contact.position.y = -.004;
  contact.renderOrder = -1;
  for (const part of root.children) if (part.name === "fallback-shadow") part.visible=false;
  root.add(contact);
}
