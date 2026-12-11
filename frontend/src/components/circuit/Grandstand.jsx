/* eslint-disable react/no-unknown-property -- react-three-fiber scene graph props */
import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";

const ROWS = 12;
const COLUMNS = 96;
const BAYS = 9;
const COUNT = ROWS * (COLUMNS + 1) + BAYS * 6;

// Local +Z faces the track. Batch the seating, terraces and steelwork in one draw.
export function Grandstand({ accent }) {
  const tiers = useRef();
  useLayoutEffect(() => {
    const transform = new THREE.Object3D();
    const color = new THREE.Color();
    let index = 0;
    function block(x,y,z,w,h,d,tint,tilt=0) {
      transform.position.set(x,y,z);
      transform.scale.set(w,h,d);
      transform.rotation.x = tilt;
      transform.updateMatrix();
      tiers.current.setMatrixAt(index,transform.matrix);
      tiers.current.setColorAt(index++,color.set(tint));
    }
    for (let row=0; row<ROWS; row++) {
      const y = -6 + row*1.05;
      const z = 14 - row*2.35;
      block(0,y,z,118,1.1,2.4,"#49505b");
      for (let col=0; col<COLUMNS; col++) {
        const hash = (row*137 + col*31 + row*col*17)%101;
        const tint = hash<18 ? accent : hash<43 ? "#becad2" : hash<74 ? "#385587" : "#152233";
        block((col-47.5)*1.2,y+1.12,z,1,1.1+hash*.007,.88,tint);
      }
    }
    for (let bay=-4; bay<=4; bay++) {
      block(bay*14,-.5,-15,.65,21,.65,"#98a4b1");
      block(bay*14,10.8,1,.58,.8,37,"#a7b4c4",-.12);
      block(bay*14,12.06,1,.43,.22,38,"#9dabb8",-.12);
      block(bay*14,-1,-15.6,13.2,15,1,"#232e40");
      block(bay*14,3.45,-16.3,11.8,2.6,.5,bay%3 ? "#9e826b" : "#526c79");
      block(bay*14,-3.1,-16.3,11.8,3.1,.5,"#101520");
    }
    tiers.current.instanceMatrix.needsUpdate = true;
    tiers.current.instanceColor.needsUpdate = true;
    tiers.current.computeBoundingSphere();
  }, [accent]);
  return <group>
    <instancedMesh ref={tiers} args={[null,null,COUNT]}>
      <boxGeometry /><meshStandardMaterial roughness={.76} />
    </instancedMesh>
    <mesh position={[0,-8,0]}><boxGeometry args={[118,3,32]} /><meshStandardMaterial color="#282f39" /></mesh>
    <mesh position={[0,11.6,1]} rotation={[-.12,0,0]}><boxGeometry args={[122,.75,38]} /><meshStandardMaterial color="#728195" metalness={.42} /></mesh>
    <mesh position={[0,7,-16.45]}><boxGeometry args={[122,.74,.4]} /><meshBasicMaterial color={accent} /></mesh>
    <mesh position={[0,13.8,20]}><boxGeometry args={[122,.55,.35]} /><meshBasicMaterial color={accent} toneMapped={false} /></mesh>
    <mesh position={[0,13.24,19.8]}><boxGeometry args={[120,.22,.24]} /><meshBasicMaterial color="#e4f6ff" /></mesh>
  </group>;
}
