import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

// Linear HDR softboxes. Long light sources trace the contours of the clear
// coat, with dark flags between the lights to give chrome a defined horizon.
export function studioLight(renderer) {
  const w = 512, h = 256;
  const pixels = new Float32Array(w*h*4);
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const u=x/w, v=y/h;
    const strip = (cx,cy,width,height) => Math.exp(-(((u-cx)/width)**8+((v-cy)/height)**4));
    const light = .025 + .18*Math.max(0,v-.48)
      + 2.2*strip(.5,.53,.53,.014) + .27*strip(.5,.395,.52,.096)
      + 7*strip(.23,.69,.184,.035) + 4.2*strip(.72,.645,.19,.02)
      + 5.5*strip(.48,.63,.015,.12) + 3*strip(.86,.85,.215,.084)
      + 1.55*strip(.39,.88,.25,.055);
    pixels.set([light*.94,light,light*1.08,1],4*(y*w+x));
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
  const floor = new Reflector(new T.PlaneGeometry(10,10), {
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
          float fade = 1.-smoothstep(.73,1.,max(edge.x,edge.y));
          float r = length(floorXY);
          vec2 uv = reflection.xy / reflection.w;
          vec3 mirror = vec3(0.);
          for(int i=-3;i<=3;i++) {
            mirror += texture2D(tDiffuse, uv + vec2(sin(float(i))*.002,float(i)*.004)).rgb;
          }
          float line = 1.-smoothstep(.003,.003 + fwidth(r), abs(r-2.67));
          float ticks = step(.87,cos(atan(floorXY.y,floorXY.x)*120.)) *
            (1.-smoothstep(.008,.02,abs(r-2.625)));
          vec3 base = vec3(.018,.021,.027) + vec3(.017)*smoothstep(0.,2.6,r);
          gl_FragColor = vec4(base + mirror*.009 + vec3(.16)*(line+.45*ticks),
            fade*.93*(1.-smoothstep(2.69,4.2,r)));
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
