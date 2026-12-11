/* eslint-disable react/no-unknown-property -- react-three-fiber scene graph props */
import { useMemo } from "react";
import * as THREE from "three";

// Cross sections from tail to nose: longitudinal position, centre height,
// half width, half height. Rounded shoulders capture the track lights.
const sections = {
  cowling: [
    [-1.42,.36,.075,.08],[-1.17,.39,.12,.14],[-.78,.44,.16,.21],
    [-.43,.48,.20,.26],[-.15,.52,.21,.315],[.04,.52,.18,.295],[.11,.48,.135,.24],
  ],
  pod: [
    [-1.05,.22,.035,.06],[-.82,.23,.09,.09],[-.53,.25,.16,.12],
    [-.08,.29,.215,.155],[.27,.32,.24,.16],[.42,.325,.23,.15],[.49,.325,.19,.12],
  ],
  nose: [
    [.66,.305,.312,.15],[.92,.31,.29,.14],[1.22,.32,.22,.115],
    [1.62,.295,.145,.09],[2.03,.225,.095,.074],[2.19,.19,.083,.058],[2.23,.19,.05,.035],
  ],
};

function loft(rows) {
  const vertices = [];
  const indices = [];
  const count = 32;
  const rounded = x => Math.sign(x)*Math.pow(Math.abs(x),.68);
  rows.forEach(([z,y,w,h],row) => {
    for (let i=0; i<count; i++) {
      const angle = i*Math.PI*2/count;
      vertices.push(w*rounded(Math.cos(angle)), y+h*rounded(Math.sin(angle)), z);
      const a = row*count+i;
      const b = row*count+(i+1)%count;
      if (row) indices.push(a-count,b-count,a, a,b-count,b);
      if (i>0 && i<count-1) {
        if (!row) indices.push(0,b,a);
        if (row===rows.length-1) indices.push(row*count,a,b);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function Bodywork({ part, paint, position, rotation }) {
  const geometry = useMemo(() => loft(sections[part]), [part]);
  return <mesh geometry={geometry} position={position} rotation={rotation} castShadow>
    <meshStandardMaterial {...paint} />
  </mesh>;
}
