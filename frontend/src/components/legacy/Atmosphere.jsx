/* eslint-disable react/no-unknown-property -- react-three-fiber scene graph props */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

const floorShader = {
  uniforms: {
    ...Reflector.ReflectorShader.uniforms, textureMatrix: { value: new THREE.Matrix4() },
    stone: { value: null }, radius: { value: 24 },
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 projected;
    varying vec2 p;
    void main(){
      p = vec2(position.x, -position.y);
      projected = textureMatrix * vec4(position,1.);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse, stone;
    uniform float radius;
    uniform vec3 color;
    varying vec4 projected;
    varying vec2 p;
    void main(){
      float rock = texture2D(stone,p/12.).r;
      float r = length(p - vec2(0.,radius)) - radius;
      float d = abs(abs(r)-1.24);
      float line = 1.-smoothstep(.007,.007+fwidth(r),d);
      float halo = exp(-d*6.);
      vec3 base = vec3(.002 + rock*rock*.52) + color*(line*.29 + halo*.04);
      base += vec3(.18,.11,.04)*(1.-smoothstep(.004,.004+fwidth(r),abs(d-.14)));
      #ifdef MIRROR
        vec2 uv = projected.xy/projected.w;
        float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
        uv.y += .009*grain + .018*rock;
        vec3 reflected = texture2D(tDiffuse,uv).rgb;
        reflected += texture2D(tDiffuse,uv+vec2(.001,.005)).rgb;
        reflected += texture2D(tDiffuse,uv-vec2(.001,.005)).rgb;
        base += min(reflected,vec3(5.)) * .083 * exp(-abs(r)*.28);
      #endif
      gl_FragColor = vec4(base,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

function createFloor(phone) {
  const plane = new THREE.PlaneGeometry(90,90);
  if (phone) return new THREE.Mesh(plane, new THREE.ShaderMaterial({
    ...floorShader, uniforms: THREE.UniformsUtils.clone(floorShader.uniforms),
  }));
  const floor = new Reflector(plane, {
    textureWidth: 640, textureHeight: 400, multisample: 0, shader: floorShader,
  });
  floor.material.defines.MIRROR = 1;
  return floor;
}

export function Hall({ phone, tint, layout, reduced }) {
  const { invalidate } = useThree();
  const floor = useMemo(() => createFloor(phone), [phone]);
  const dust = useRef();
  const motes = useMemo(() => Float32Array.from({ length: (phone ? 210 : 900)*3 },
    (_, i) => Math.random()*[27,8,10][i%3] - [13.5,0,4][i%3]), [phone]);

  useEffect(() => {
    const stone = new THREE.TextureLoader().load("/images/legacy/stone.webp", () => invalidate());
    stone.wrapS = stone.wrapT = THREE.MirroredRepeatWrapping;
    floor.material.uniforms.stone.value = stone;
    invalidate();
    return () => {
      stone.dispose();
      floor.geometry.dispose();
      if (floor.isReflector) floor.dispose();
      else floor.material.dispose();
    };
  }, [floor, invalidate]);

  useFrame(({ clock }) => {
    floor.material.uniforms.radius.value = layout.radius;
    if (dust.current) {
      dust.current.position.y = .32 * Math.sin(clock.elapsedTime*.31);
      dust.current.rotation.y = clock.elapsedTime*.012;
    }
  });
  return <>
    <color attach="background" args={["#050508"]} />
    <primitive object={floor} rotation-x={-Math.PI/2} material-uniforms-color-value={tint} />
    <mesh position={[0,8,-6]}>
      <planeGeometry args={[70,16]} />
      <shaderMaterial uniforms={{ tint: { value: tint } }} vertexShader={vertex} fragmentShader={wall} />
    </mesh>
    {!reduced && <points ref={dust}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[motes,3]} /></bufferGeometry>
      <pointsMaterial color="#ffdda1" size={.026} transparent opacity={.52} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>}
  </>;
}

const vertex = `
  varying vec2 vUv;
  void main(){
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`;

const wall = `
  uniform vec3 tint;
  varying vec2 vUv;
  void main(){
    float x = vUv.x*48.;
    float seam = abs(fract(x)-.5);
    float y = vUv.y;
    float haze = exp(-y*6.);
    float slats = .5+.5*sin(x*50.265);
    float glow = exp(-seam*12.) + 1.5*exp(-seam*190.);
    vec3 c = vec3(.018,.018,.024) + (tint+.14)*haze*(.075+slats*.026+glow*.11);
    c += tint*.095*exp(-abs(y-.025)*550.);
    gl_FragColor = vec4(c,1.);
  }`;

// A tapered light sheet behind each cup. Two widths give it a hot core and
// a diffuse exterior, without drawing through the polished metal.
const beam = `
  uniform vec3 hue;
  uniform float intensity, gold;
  varying vec2 vUv;
  void main(){
    float y = vUv.y;
    float x = abs(vUv.x-.5)*2./(1.-y*.78);
    float soft = exp(-x*x*6.);
    float core = exp(-x*x*32.);
    float glow = exp(-y*4.)*.65 + .35 + .22*sin(3.*y);
    float shafts = .95 + .05*sin(x*75.) + .045*cos(x*126.);
    float alpha = (soft+core*.55)*glow*shafts*smoothstep(.089,.15,y)*(1.-smoothstep(.72,1.,y));
    float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
    // Local bloom at the rolled lip and the flared foot, in the beam pass.
    vec2 edge = vec2(abs(vUv.x-.5)*4.2, y*8.);
    float lip = length(edge-vec2(.55,3.1));
    float foot = length(edge-vec2(.36,.87));
    float bloom = gold * (.46*exp(-lip*4.)+.37*exp(-foot*5.));
    gl_FragColor = vec4(hue,(alpha*(1.+grain*.19)+bloom)*intensity);
  }`;

export function Shaft({ light, hue, empty }) {
  const uniforms = useMemo(() => ({ hue: { value: hue }, intensity: { value: 0 }, gold: { value: empty ? 0 : 1 } }), [hue, empty]);
  return <mesh position={[0,4,empty ? .1 : -.36]}>
    <planeGeometry args={[4.2,8]} />
    <shaderMaterial ref={light} uniforms={uniforms} transparent depthWrite={false}
      blending={THREE.AdditiveBlending} vertexShader={vertex} fragmentShader={beam} />
  </mesh>;
}
