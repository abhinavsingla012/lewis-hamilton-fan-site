/* eslint-disable react/no-unknown-property -- react-three-fiber scene graph props */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { buildPark, PARK_SIZE, WHEEL, WING } from "../../three/venue";
import { wallClear, WALL_OFFSET } from "../../three/circuitCurve";
import { glow } from "../../three/circuitMath";

// One draw per material, regardless of the number of lights, cabins or trees.
// Each item stores [position, size, color, optional Euler angles].
function Batch({ items, foliage = false }) {
  const instances = useRef();
  useLayoutEffect(() => {
    const mesh = instances.current;
    const transform = new THREE.Object3D();
    const color = new THREE.Color();
    items.forEach(([position, scale, tint, rotation = [0,0,0]], i) => {
      transform.position.fromArray(position);
      transform.scale.fromArray(scale);
      transform.rotation.fromArray(rotation);
      transform.updateMatrix();
      mesh.setMatrixAt(i,transform.matrix);
      mesh.setColorAt(i,color.set(tint));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={instances} args={[null,null,items.length]}>
    {foliage ? <icosahedronGeometry args={[1,0]} /> : <boxGeometry />}
    {foliage ? <meshLambertMaterial flatShading /> : <meshBasicMaterial toneMapped={false} />}
  </instancedMesh>;
}

function ObservationWheel({ accent, reduced }) {
  const rotor = useRef();
  const neon = useMemo(() => glow(accent,1.42), [accent]);
  const radius = WHEEL.radius;
  const spokes = useMemo(() => {
    const items = [];
    for (let i=0; i<36; i++) {
      const a = i*Math.PI/18;
      const x = radius*Math.cos(a), y = radius*Math.sin(a);
      items.push([[x*.5,y*.5,0],[radius,.48,.6],i%3 ? "#8294ad" : neon,[0,0,a]]);
      // Paired lights at the perimeter pick out the cabins from above.
      items.push([[x,y,0],[2.8,2.8,6],i%3 ? "#ffcf88" : neon,[0,0,a]]);
    }
    return items;
  }, [radius,neon]);
  useFrame((_,dt) => {
    if (!reduced) rotor.current.rotation.z += Math.min(dt,.06)*.085;
  });
  return <group position={[WHEEL.x,radius+9,WHEEL.z]} rotation={[0,.31,0]}>
    {[-1,1].map(sign => <mesh key={sign} position={[sign*12,-30,6]} rotation={[0,0,sign*.38]}>
      <boxGeometry args={[2.8,66,3]} /><meshStandardMaterial color="#748599" />
    </mesh>)}
    <group ref={rotor}>
      <Batch items={spokes} />
      <mesh><torusGeometry args={[radius,.78,6,112]} /><meshBasicMaterial color={neon} toneMapped={false} /></mesh>
      <mesh><torusGeometry args={[radius-4,.49,6,112]} /><meshBasicMaterial color="#ffd294" /></mesh>
    </group>
    <mesh rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[5,5,17,24]} /><meshBasicMaterial color={neon} toneMapped={false} /></mesh>
  </group>;
}

// A stylised Silverstone Wing with rising, folded roof sections, open garages
// below the glazed hospitality floor and a line of transporters behind it.
function PitWing({ accent }) {
  const pieces = useMemo(() => {
    const parts = [];
    const strip = glow(accent,1.25);
    const box = (x,y,z,w,h,d,tint,tilt=0) => parts.push([[x,y,z],[w,h,d],tint,[0,0,tilt]]);
    box(0,8,0,176,17,32,"#141b28");
    box(0,10,0,179,1.25,36,"#818c94");
    box(0,17,0,179,1.2,36,"#586774");
    for (let i=0;i<16;i++) {
      const x = (i-7.5)*11;
      box(x,4.5,-16.2,9.5,7,1,"#333f4c");
      box(x,7.7,-17,8.8,.9,1,"#ffd597");
      box(x-5,4.6,-17,.7,9,1.3,"#707881");
      for (const s of [-1,1]) {
        box(x,13.4,s*16.6,10,4.5,1,i%3 ? "#7391a0" : "#e1ae77");
        box(x,10.5,s*18,10.9,.55,.5,strip);
      }
      box(x,2.3,26,6,5,12,i%4 ? "#556275" : accent);
      box(x,5,26,6,.5,12,"#929ca5");
    }
    for (let i=0; i<4; i++) {
      const x = (i-1.5)*44;
      const slope = i%2 === 0 ? .22 : .36;
      const height = 18+22*Math.tan(slope);
      const span = 44/Math.cos(slope);
      box(x,height,0,span,1.3,42,i%2 ? "#a1adba" : "#778ba2",slope);
      box(x+21,height,0,1,2*(height-18),37,"#495365");
      for (const side of [-1,1]) box(x,height,side*21,span,.95,.8,strip,slope);
      for (let j=-14;j<=14;j+=7) box(x,height+.74,j,span,.24,.37,"#c4cccf",slope);
    }
    return parts;
  },[accent]);
  return <group position={[WING.x,0,WING.z]} rotation={[0,WING.angle,0]}>
    <Batch items={pieces} />
  </group>;
}

function trackLights(curve, lights, accent) {
  const lamps = [];
  const led = glow(accent,1.15);
  const warm = new THREE.Color("#ffb665").multiplyScalar(2);
  for (const [x,z] of lights) {
    lamps.push([[x,2.6,z],[.4,6,.4],"#47515d"], [[x,5.8,z],[1.6,1,1.6],warm]);
  }
  const point = new THREE.Vector3(), tangent = new THREE.Vector3();
  for (let i=0; i<220; i++) {
    curve.getPointAt(i/220,point);
    curve.getTangentAt(i/220,tangent);
    const yaw = Math.atan2(tangent.x,tangent.z);
    for (const side of [-1,1]) {
      const x = point.x+side*WALL_OFFSET*Math.cos(yaw), z = point.z-side*WALL_OFFSET*Math.sin(yaw);
      if (!wallClear(curve,x,z)) continue;
      lamps.push([[x,point.y+3.45,z],[.55,.52,7],i%6 ? led : "#efdfcb",[0,yaw,0]]);
    }
  }
  return lamps;
}

export function NightPark({ curve, stands, lamps, accent, quality }) {
  const { mobile, reduced } = quality;
  const park = useMemo(() => buildPark(curve,stands,lamps,mobile),[curve,stands,lamps,mobile]);
  useEffect(() => () => park.texture.dispose(), [park]);
  const canopy = useMemo(() => park.trees.map(([x,z,r,t]) => [
    [x,r*.64,z], [r,r*(.88+t*.63),r], t<.5 ? "#152b2c" : "#203436", [0,t*6,.14],
  ]),[park]);
  const lights = useMemo(() => trackLights(curve,park.lights,accent),[curve,park,accent]);
  return <group>
    <mesh rotation={[-Math.PI/2,0,0]} position-y={-.55}>
      <planeGeometry args={[PARK_SIZE,PARK_SIZE]} />
      <meshBasicMaterial map={park.texture} />
    </mesh>
    <Batch items={canopy} foliage />
    <Batch items={lights} />
    <PitWing accent={accent} />
    <ObservationWheel accent={accent} reduced={reduced} />
  </group>;
}
