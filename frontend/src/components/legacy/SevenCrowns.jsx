/* eslint-disable react/no-unknown-property -- react-three-fiber scene graph props */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { TITLES } from "../../data/titles";
import { Hall, Shaft } from "./Atmosphere";
import { buildChampionshipTrophy, ChampionshipTrophy } from "./ChampionshipTrophy";
import { engraving, turned, studio } from "./plinth";

const exhibits = [...TITLES, null];
const hues = { ferrari: "#ff4833", mercedes: "#00d2be", mclaren: "#ff8b23" };
const { lerp, damp } = THREE.MathUtils;
const arc = (index, radius) => (index - 3.5) * 2.45 / radius;
const plinthTop = .71;
const plinth = [
  [0,0],[1,0],[1,.065],[.97,.095],[.92,.105],[.92,.14],[.88,.16],[.88,.58],
  [.91,.6],[.91,.65],[.88,.68],[.79,.69],[.78,plinthTop],[0,plinthTop],
];

function Exhibit({ env, model, title, index, step, tint, spin, hover, onHover, onPick, layout, reduced }) {
  const base = useRef(), stone = useRef(), pool = useRef(), cup = useRef(), light = useRef(), ring = useRef(), plate = useRef();
  const brightness = useRef(1);
  const focused = step === index + 1;
  const hovered = !step && hover === index;
  const label = useMemo(() => engraving(title?.year || "VIII"), [title]);
  const hue = useMemo(() => title ? new THREE.Color("#ffe5ad").lerp(tint,.24) :
    tint.clone().lerp(new THREE.Color("#fff3d9"),.34), [tint,title]);
  const rim = useMemo(() => title ? new THREE.Color(title.accent) : tint, [title, tint]);
  const pedestal = useMemo(() => turned(plinth), []);
  useEffect(() => () => {
    label.dispose();
    pedestal.dispose();
  }, [label,pedestal]);

  useFrame((_, dt) => {
    const radius = layout.radius;
    const angle = arc(index, radius);
    const x = radius * Math.sin(angle);
    const z = radius * (1 - Math.cos(angle));
    base.current.position.set(x,0,z);
    base.current.rotation.y = Math.atan2(layout.eye.x-x, layout.eye.z-z);
    const target = focused || hovered ? 1.15 : step ? .02 : .88;
    const level = reduced ? target : damp(brightness.current,target,5,dt);
    brightness.current = level;
    plate.current.opacity = Math.min(1,level);
    stone.current.envMapIntensity = level * .16;
    if (pool.current) pool.current.uniforms.power.value = level;
    ring.current.color.copy(rim).multiplyScalar(level*1.7);
    light.current.uniforms.intensity.value = level * (title ? .26 : .51);
    if (!cup.current) return;
    if (focused && !reduced) {
      cup.current.rotation.y += spin.current.delta + (spin.current.dragging ? 0 : .2*Math.min(dt,.1));
      spin.current.delta = 0;
    } else {
      const angle = cup.current.rotation.y;
      cup.current.rotation.y = reduced ? 0 : damp(Math.atan2(Math.sin(angle), Math.cos(angle)), 0, 6, dt);
    }
  });

  return <group ref={base}>
    <mesh geometry={pedestal}>
      <meshStandardMaterial color="#181920" metalness={.81} roughness={.32} ref={stone} envMap={env} />
    </mesh>
    <mesh rotation-x={-Math.PI/2} position-y={.65}>
      <torusGeometry args={[.908,.011,6,80]} />
      <meshBasicMaterial ref={ring} toneMapped={false} />
    </mesh>
    <mesh rotation-x={-Math.PI/2} position-y={.105}>
      <torusGeometry args={[.949,.012,6,80]} />
      <meshBasicMaterial color={step && !focused ? "#241e15" : "#b58d53"} />
    </mesh>
    <mesh position={[0,.375,.888]}>
      <planeGeometry args={[1.08,.27]} />
      <meshBasicMaterial ref={plate} map={label} transparent depthWrite={false} toneMapped={false} />
    </mesh>
    {title ? <group ref={cup} position-y={plinthTop} scale={1.25}>
      <ChampionshipTrophy model={model} bright={focused || (!step && hover == null) || hovered} reduced={reduced} />
    </group> :
      <mesh position-y={.714} rotation-x={-Math.PI/2}>
        <circleGeometry args={[.75,80]} />
        <shaderMaterial ref={pool} uniforms={{ tint: { value: tint }, power: { value: 1 } }}
          vertexShader="varying vec2 p; void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
          fragmentShader="varying vec2 p;uniform vec3 tint;uniform float power;void main(){float d=length(p);gl_FragColor=vec4(power*((.45+tint)*exp(-d*d*14.)+tint*.48*exp(-abs(d-.46)*180.)),1.);}" />
      </mesh>}
    <Shaft light={light} hue={hue} empty={!title} />
    {!step && <mesh position-y={1.55}
      onPointerOver={e => { e.stopPropagation(); onHover(index); }}
      onPointerOut={() => onHover(null)}
      onClick={e => { e.stopPropagation(); if (e.delta < 9) onPick(index+1); }}>
      <boxGeometry args={[1.87,3.1,1.1]} />
      <meshBasicMaterial visible={false} />
    </mesh>}
  </group>;
}

export function SevenCrowns({ step, teamTheme, reduced, phone, ...interaction }) {
  const { size, camera } = useThree();
  const model = useMemo(buildChampionshipTrophy, []);
  useEffect(() => () => model.dispose(), [model]);
  const env = useMemo(studio, []);
  useEffect(() => () => env.dispose(), [env]);
  const tint = useMemo(() => new THREE.Color(hues[teamTheme]), [teamTheme]);
  const layout = useMemo(() => ({ radius: 24, eye: camera.position }), [camera]);
  const pose = useRef(null);
  const parallax = useMemo(() => new THREE.Vector2(), []);
  const shot = useMemo(() => {
    const aspect = size.width / size.height;
    const radius = phone && !step ? 3.65 : 24;
    const angle = step ? arc(step-1,radius) : 0;
    const distance = step ? (phone ? (step === exhibits.length ? 9 : 14.5) : 7.35) :
      phone ? Math.max(14,13.15/aspect) : Math.max(15.6,2+26.2/aspect);
    return {
      radius, x: radius*Math.sin(angle), z: radius*(1-Math.cos(angle)) + (phone && !step ? 2.6 : 0),
      y: step === exhibits.length ? .95 : 1.57, pitch: step ? (step === exhibits.length ? .34 : .145) : phone ? .88 : .19,
      distance, left: step && !phone ? -.19 : 0,
      top: phone ? (step ? .135 : .083) : step ? .028 : -.008,
    };
  }, [phone,step,size]);

  // Interpolate lens shift as well as position, so the exhibit stays upright
  // in the right third of the frame without orbiting through adjacent cups.
  useFrame(({pointer,clock},dt) => {
    if (pose.current?.to !== shot) {
      const from = pose.current?.value || shot;
      pose.current = { from, to: shot, start: clock.elapsedTime, value: {...from} };
    }
    const {from,start,value} = pose.current;
    const t = reduced ? 1 : THREE.MathUtils.smootherstep(clock.elapsedTime-start,0,1.2);
    for (const key in shot) value[key] = lerp(from[key],shot[key],t);
    layout.radius = value.radius;
    parallax.lerp(pointer,1-Math.exp(-dt*3));
    const dx = reduced || phone ? 0 : parallax.x*.24;
    const dy = reduced || phone ? 0 : parallax.y*.13;
    camera.position.set(value.x+dx,value.y+value.distance*Math.sin(value.pitch)+dy,
      value.z+value.distance*Math.cos(value.pitch));
    camera.lookAt(value.x,value.y,value.z);
    camera.setViewOffset(size.width,size.height,value.left*size.width,value.top*size.height,size.width,size.height);
  }, -1);

  return <>
    <Hall {...{ phone,tint,layout,reduced }} />
    {exhibits.map((title,index) => <Exhibit key={index} {...{ env,model,title,index,step,tint,layout,reduced }} {...interaction} />)}
  </>;
}
