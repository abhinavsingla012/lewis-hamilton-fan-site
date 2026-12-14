import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { models } from "./models.js";

// Illustrative assemblies, built only when the visitor removes the bodywork.
// Batch repeated parts by finish to keep the exposed view cheap to orbit.
export function powertrain(car) {
  const {axle} = models[car.id];
  const v8 = car.year < 2010, ferrari = car.year === 2025;
  const group = new T.Group();
  const batches = new Map();
  const finish = (color,metalness,roughness) => new T.MeshStandardMaterial({color,metalness,roughness});
  const graphite=finish("#292c30",.43,.36), alloy=finish("#afb5bc",.81,.3);
  const magnesium=finish("#73675a",.65,.43), hot=finish("#af815d",.78,.34);
  const cable=finish("#111317",.12,.65), orange=finish("#d6610b",.23,.48);
  const head=ferrari ? finish("#a5071b",.33,.4) : graphite;
  function place(geo,mat,x=0,y=0,z=0,roll=0,pitch=0) {
    if(!batches.has(mat)) batches.set(mat,[]);
    geo.rotateX(roll).rotateZ(pitch).translate(x,y,z);
    batches.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  }
  function block(mat,x,y,z,l,h,w,r=.008,roll=0,pitch=0) {
    place(new RoundedBoxGeometry(l,h,w,1,r),mat,x,y,z,roll,pitch);
  }
  function line(mat,r,...points) {
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    place(new T.TubeGeometry(path,points.length*5,r,10),mat);
  }
  function shaft(mat,x,y,z,r,length) {
    place(new T.CylinderGeometry(r,r,length,32),mat,x,y,z,0,Math.PI/2);
  }
  const center=v8 ? .714 : .84, length=v8 ? .502 : .439;
  const turbine=center+length/2+.11;
  block(graphite,.225,.38,0,.37,.489,.436,.046);
  block(graphite,.433,.335,0,.08,.415,.448,.019);
  block(magnesium,center,.252,0,length,.215,.272,.032);
  block(graphite,center,.535,0,length,.139,.234,.046);
  block(graphite,(axle+turbine)/2,.272,0,axle-turbine+.16,.31,.249,.054);
  shaft(magnesium,axle,.31,0,.115,.172);
  line(graphite,.087,[.08,.79,0],[.236,.776,0],[.456,.658,0],[v8 ? center : ferrari ? turbine-.12 : .547,v8 ? .574 : .455,0]);
  if(!v8) {
    const compressor=ferrari ? turbine-.124 : center-length/2-.092;
    shaft(alloy,(compressor+turbine)/2,.418,0,.038,turbine-compressor);
    for (const x of [compressor,turbine]) {
      const material=x===compressor ? alloy : hot;
      shaft(material,x,.418,0,.105,.118);
      place(new T.TorusGeometry(.094,.036,12,32).rotateY(Math.PI/2),material,x,.418,0);
    }
    shaft(hot,(turbine+axle)/2,.417,0,.059,axle-turbine+.05);
    shaft(magnesium,center,.221,.174,.074,.312);
    line(orange,.012,[center,.233,.239],[.52,.28,.255],[.36,.253,.25],[.226,.232,.228]);
  }
  for(const s of [-1,1]) {
    block(magnesium,center,.354,.139*s,length,.19,.156,.014,s*Math.PI/4);
    block(head,center,.442,.214*s,length+.022,.066,.16,.014,s*Math.PI/4);
    block(alloy,center,.47,.237*s,length-.048,.006,.018,.002,s*Math.PI/4);
    const cylinders=v8 ? 4 : 3;
    for(let i=0;i<cylinders;i++) {
      const x=center+length*((i+.5)/cylinders-.5);
      line(alloy,.031,[x,.52,0],[x,.528,.119*s],[x,.45,.175*s]);
      line(hot,.022,[x,.348,.226*s],[x,.31,(.293+i*.026)*s],
        [center+.247,.286+i*.029,.314*s],[v8 ? 1.095 : turbine,.428,v8 ? .241*s : .102*s]);
      line(cable,.009,[x,.485,.19*s],[x,.508,.18*s],[center-.214,.502,.137*s]);
      for(const z of [.173,.261]) line(alloy,.006,[x,.493-(z-.173),z*s],[x,.505-(z-.173),z*s]);
    }
    // The side frames support the cooling cores between tub and floor.
    for (const x of [-.055,.333]) {
      line(graphite,.016,[x,.134,.268*s],[x,.139,.572*s],[x,.297,.535*s],
        [x,.365,.428*s],[x,.312,.211*s]);
    }
    block(graphite,.139,.138,.438*s,.546,.042,.328);
    block(magnesium,.494,.332,.281*s,.089,.229,.089,.026);
    shaft(alloy,.494,.447,.281*s,.034,.089);
    line(cable,.017,[-.079,.469,.412*s],[.063,.508,.337*s],[.36,.514,.313*s],[.49,.447,.279*s]);
    line(cable,.011,[.443,.434,.191*s],[center,.566,.131*s],[center+.239,.47,.147*s],[turbine,.277,.141*s]);
    for(const dx of [-.174,-.087,0,.087,.174])
      line(alloy,.006,[center+dx,.423,.267*s],[center+dx,.442,.283*s]);
    if(s>0) for(const x of [.397,.472,.544]) {
      line(alloy,.013,[x,.557,.059*s],[x,.567,0],[x,.557,-.059*s]);
    }
    // Canted radiator matrices, headers, water lines and half shafts.
    const angle = ferrari ? .6 : car.year===2020 ? .47 : .31;
    block(graphite,.149,.331,.466*s,.505,.066,.277,.012,0,-angle);
    for(let i=-19;i<=19;i++)
      block(alloy,.149+i*.012*Math.cos(angle),.368-i*.012*Math.sin(angle),.466*s,.005,.01,.251,.002,0,-angle);
    for(const edge of [-1,1])
      block(magnesium,.149+edge*.253*Math.cos(angle),.331-edge*.253*Math.sin(angle),.466*s,.039,.084,.283,.012,0,-angle);
    line(cable,.022,[.348,.299,.529*s],[.48,.252,.435*s],[center,.248,.183*s]);
    line(alloy,.015,[axle,.31,0],[axle,.332,.74*s]);
    if(!v8) {
      line(orange,.009,[.426,.244,.249*s],[.497,.264,.335*s],[.597,.198,.318*s],[.805,.183,.196*s]);
      line(alloy,.027,[center-.133,.484,.194*s],[.603,.524,.243*s],[.463,.421,.341*s],[.34,.239,.39*s]);
    }
    if(v8) line(hot,.042,[1.09,.423,.241*s],[1.172,.47,(car.year===2007 ? .23 : .192)*s]);
  }
  for(const [material,geometries] of batches) {
    const mesh=new T.Mesh(mergeGeometries(geometries),material);
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  }
  return group;
}
