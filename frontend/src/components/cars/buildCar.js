import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { livery } from "./livery";
import { models } from "./models";

const pi = Math.PI;
const sides = [-1, 1];

// Loft rounded cross sections along the wheelbase. Each row is x, centre height,
// half-height, half-width and lateral offset from the centreline.
function shell(rows, projection) {
  const points = [], faces = [];
  const n = 40;
  const round = v => Math.sign(v) * Math.abs(v) ** .68;
  rows.forEach(([x, y, h, w, z = 0], i) => {
    for (let j = 0; j < n; j++) {
      const angle = j * 2 * pi / n;
      points.push(x, y + h * round(Math.cos(angle)), z + w * round(Math.sin(angle)));
      const a = i * n + j, b = i * n + (j + 1) % n;
      if (i) faces.push(a-n, b-n, a, a, b-n, b);
      if (j > 0 && j < n-1) {
        if (!i) faces.push(0, b, a);
        if (i === rows.length-1) faces.push(i*n, a, b);
      }
    }
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  if (!projection) return geometry;

  // Split triangles at the top and bottom centre seams so that opposite
  // sides of the engine cover never interpolate between artwork panels.
  const surface = geometry.toNonIndexed();
  geometry.dispose();
  const pos = surface.attributes.position;
  const uv = [];
  const [start,end,bottom,top,side] = projection;
  const sections = new Map(rows.map(([x,y,h]) => [Math.fround(x),{y,h}]));
  for (let i=0; i<pos.count; i+=3) {
    const flank = side === "nose" && Math.abs(
      surface.attributes.normal.getZ(i)+surface.attributes.normal.getZ(i+1)+surface.attributes.normal.getZ(i+2)
    ) > 2.07;
    const far = side && side !== "nose" ? side < 0 : pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2)<0;
    for (let j=i; j<i+3; j++) {
      const x = (pos.getX(j)-start)/(end-start);
      const section = sections.get(pos.getX(j));
      // Bend the artwork down with the shoulder instead of smearing it
      // across the spine as the sidepods and engine cover taper.
      const y = side === "nose" ? 0 : side
        ? .5 + (pos.getY(j)-section.y)/(2*section.h)
        : (pos.getY(j)-bottom)/(Math.min(top,section.y+section.h)-bottom);
      if (flank) {
        const u = T.MathUtils.clamp((pos.getX(j)-start)/(-.37-start),.002,.998);
        uv.push(.5+u*.5, (far ? 0 : .5)+T.MathUtils.clamp(pos.getY(j)/.64,.002,.998)*.5);
      } else if (side === "nose") uv.push(.25+pos.getZ(j)/1.24,T.MathUtils.clamp(x,0,1));
      else uv.push(x,((far ? 0 : 1)+T.MathUtils.clamp(y,.002,.998))/2);
    }
  }
  surface.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  return surface;
}

function graphic(draw) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.translate(256, 256);
  draw(ctx);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
}

export function buildCar(car) {
  const { base, trim, axle, track, wing, nose, blades } = models[car.id];
  const early = car.year < 2010, ferrari = car.year === 2025;
  const radius = ferrari ? .36 : .33;
  const root = new T.Group();
  const paint = (color, metalness = .42, roughness = .29) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const body = paint(base, ferrari ? .35 : .74, .2);
  const accent = paint(trim, .26);
  const carbon = paint("#191b21", .48, .38);
  const rubber = paint("#18181b", .04, .78);
  const black = paint("#06070a", .1, .55);
  const alloy = paint("#9da5ad", .8);
  const gold = paint("#d29949", .7);
  const add = (geo, mat, x=0, y=0, z=0) => {
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x,y,z);
    if (!mat.transparent && !geo.isPlaneGeometry) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    root.add(mesh);
    return mesh;
  };
  const box = (mat,x,y,z,l,h,w,r=.008) =>
    add(new RoundedBoxGeometry(l,h,w,1,r), mat,x,y,z);
  const pipe = (mat, r, ...points) => {
    const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    return add(new T.TubeGeometry(path, points.length === 2 ? 1 : 28, r, 8), mat);
  };
  const panels = {};
  for (const part of ["pod","cover","nose","endplate","front","rear"]) {
    panels[part] = livery(car,part,early ? .68 : ferrari ? .2 : .39);
  }
  function plate(part,s,x,y,z,w,h) {
    const plane = new T.PlaneGeometry(w,h);
    const uv = plane.attributes.uv;
    for (let i=0;i<uv.count;i++) {
      uv.setXY(i,s>0 ? uv.getX(i) : 1-uv.getX(i),(uv.getY(i)+(s>0 ? 1 : 0))/2);
    }
    add(plane,panels[part],x,y,z*s).rotation.y = s>0 ? 0 : pi;
  }
  const tyreColor = {2014:"#1682ec",2018:"#fcdf24",2019:"#ff2636",2020:"#ffdb32",2025:"#f7f6e9"}[car.year];
  const scarlet = paint("#aa0015",.35);
  const turquoise = paint("#00b5af",.24);
  // Floor, monocoque, tapered nose and airbox.
  const tip = -axle - .76;
  const floor = paint("#090a0e",.09,.79);
  floor.envMapIntensity = .25;
  add(shell([[-.93,.085,.025,.23],[-.48,.085,.025,track*.73],
    [-.27,.085,.025,track*.93],[axle-.37,.085,.025,track*.83],
    [axle+.16,.085,.025,.49]]),floor);
  add(shell([
    [tip,nose,.042,.073],[tip+.1,nose+.02,.067,.105],
    [-axle,.385,.085,.145],[-1.12,.455,.118,.205],[-.78,.46,.16,.27],
    [-.5,.365,.23,.305],[.18,.36,.24,.31],[.96,.27,.175,.24],[axle+.1,.22,.12,.14],
  ],[tip,-.68,0,1,"nose"]),panels.nose);
  const crown = early ? .52 : car.year === 2014 ? .37 : ferrari ? .63 : .78;
  add(shell([
    [.041,.663,.211,.146],[.105,.681,.282,.18],[.26,.662,.299,.215],
    [crown,.636,.306,.208],[crown+.14,.591,.278,.176],
    [axle-.35,.515,.242,.148],[axle-.15,.444,.164,.098],[axle+.02,.359,.084,.081],
  ],[.04,axle+.02,.25,.965]),panels.cover);
  box(black,.05,.806,0,.054,.162,.224,.027);
  box(carbon,.21,.989,0,.052,.075,.05);
  box(ferrari || car.year === 2007 ? paint("#faff11") : early ? accent : carbon,.205,1.041,0,.08,.051,.31,.024);
  if (early) pipe(accent,.009,[.14,.966,0],[.45,.946,0],[.69,.854,0],[axle-.35,.683,0]);
  box(body,-.232,.524,0,.664,.157,.545,.074);
  box(black,-.25,.576,0,.56,.09,.416,.045);
  const helmet = add(new T.SphereGeometry(.155,32,20),paint(car.year === 2020 ? "#7137be" : early || ferrari ? "#ffce05" : "#efeff1"),-.14,.672,0);
  helmet.scale.y = 1.1;
  const helmetTrim = paint(early ? "#d82017" : ferrari ? "#c91314" : "#e4e4ed",.5);
  for (const angle of [.87,1.8,2.05]) {
    const band = add(new T.SphereGeometry(.156,40,6,0,2*pi,angle,.083),helmetTrim,-.14,.672,0);
    band.scale.y = 1.1;
  }
  const visor = add(new T.SphereGeometry(.16,32,16,0,2*pi,1.16,.56),carbon,-.15,.675,0);
  visor.scale.x = 1.04;
  visor.material = paint("#101a29",.86,.1);
  for(const x of [-.93,-.865]) pipe(black,.004,[x,.6,0],[x+.02,.72,0]);
  if (car.year >= 2018) {
    const halo = ferrari ? body : carbon;
    pipe(halo,.025,[.08,.615,-.24],[-.32,.765,-.25],[-.56,.79,0],[-.32,.765,.25],[.08,.615,.24]);
    pipe(halo,.021,[-.56,.79,0],[-.6,.48,0]);
  }

  // Wheel faces are shared by all four tyres.
  const sidewall = graphic(ctx => {
    ctx.strokeStyle = early ? "#ececec" : tyreColor;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 9;
    if (!early) {
      ctx.beginPath();
      for (const start of [0,pi]) { ctx.moveTo(227*Math.cos(start-.74),227*Math.sin(start-.74)); ctx.arc(0,0,227,start-.74,start+.74); }
      ctx.stroke();
    }
    ctx.font = "italic bold 33px Arial";
    ctx.textAlign = "center";
    for (const word of early ? ["BRIDGESTONE","POTENZA"] : ["PIRELLI","P ZERO"]) {
      ctx.save();
      ctx.rotate(-(word.length-1)*.069);
      for (const c of word) { ctx.fillText(c,0,-184); ctx.rotate(.138); }
      ctx.restore();
      ctx.rotate(pi);
    }
  });
  function wheel(x,s,width) {
    const z = track*s, face = z+s*width/2;
    const rim = ferrari ? .225 : .17;
    const profile = [[rim,-width/2],[radius-.038,-width/2],[radius-.012,-width/2+.009],
      [radius,-width/2+.035],[radius,width/2-.035],[radius-.012,width/2-.009],
      [radius-.038,width/2],[rim,width/2],[rim,-width/2]];
    add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),64),rubber,x,radius,z).rotation.x = pi/2;
    const disc = (r,d,mat,offset) => {
      add(new T.CylinderGeometry(r,r,d,48),mat,x,radius,face+s*offset).rotation.x = pi/2;
    };
    disc(rim,.09,carbon,-.052);
    disc(rim*.78,.022,early ? black : alloy,-.034);
    disc(.058,.046,carbon,-.006);
    disc(.029,.05,gold,.006);
    for(let i=0;i<10;i++) {
      const a = i*pi/5;
      box(carbon,x+Math.cos(a)*rim*.56,radius+Math.sin(a)*rim*.56,face-s*.006,
        rim*.85,.022,.024).rotation.z = a;
    }
    if (ferrari || car.year === 2008) disc(rim*.98,.012,ferrari ? scarlet : carbon,.01);
    add(new T.TorusGeometry(rim,.008,8,48),early ? alloy : ferrari ? black : turquoise,x,radius,face);
    add(new T.PlaneGeometry(radius*2,radius*2),sidewall,x,radius,face+s*.002).rotation.y = s > 0 ? 0 : pi;
    if (ferrari) {
      disc(.096,.016,black,.022);
      disc(.034,.021,gold,.028);
    }
    for (let i=0;i<12;i++) {
      const a = i*pi/6;
      add(new T.CircleGeometry(.005,6),alloy,x+Math.sin(a)*rim*.86,
        radius+Math.cos(a)*rim*.86,face+s*.017).rotation.y = s>0 ? 0 : pi;
    }
    if (car.year === 2014) for (let i=-4;i<=4;i++) {
      add(new T.TorusGeometry(radius,.004,5,64),black,x,radius,z+i*.028);
    }
    if (early) for(const offset of [-.09,-.03,.03,.09]) {
      add(new T.TorusGeometry(radius,.005,6,64),black,x,radius,z+offset);
    }
  }

  for (const s of sides) {
    wheel(-axle,s,early ? .27 : .305);
    wheel(axle,s,early ? .33 : .395);
    for(const x of [-axle,axle]) {
      for(const h of [.22,.395]) for(const offset of [-.34,.34]) {
        pipe(carbon,.015,[x+offset,h,.12*s],[x,h-.045,track*s]);
      }
    }
    const pod = ferrari ? .53 : early ? .455 : .5;
    add(shell([
      [-.39,.427,.096,.184,pod*s],[-.305,.415,.155,.225,pod*s],
      [-.06,.355,.231,.237,pod*s],[.27,.34,.219,.224,(pod-.014)*s],
      [.65,.317,.187,.203,.44*s],[.94,.274,.144,.166,.357*s],[axle-.25,.202,.086,.086,.239*s],
    ],[-.39,axle-.25,.12,.59,s]),panels.pod);
    // Brake ducts, floor fences and the vanes ahead of the sidepod inlet.
    for (const x of [-axle,axle]) box(carbon,x-.04,.318,(track-.19)*s,.184,.238,.092,.026);
    for(let i=0; i<(early ? 2 : ferrari ? 4 : 6); i++) {
      box(carbon,-.41+i*.041,.143,(.609+i*.021)*s,.178,.112,.012).rotation.y = -.31*s;
    }
    if (!ferrari) {
      box(carbon,-.41,.28,.621*s,.121,.316,.016).rotation.z = -.27;
      box(early ? body : turquoise,-.46,.423,.624*s,.107,.019,.023);
    }
    box(black,-.396,.432,pod*s,.04,.135,.323,.02);
    pipe(carbon,.014,[-.54,.505,.246*s],[-.49,.622,.52*s]);
    box(body,-.49,.632,.549*s,.093,.067,.164,.03);
    box(carbon,.375,.112,track*.856*s,1.51,.042,.024);
    box(carbon,.325,.092,track*.825*s,1.43,.017,.102);
    box(carbon,tip+.119,nose*.56,.072*s,.12,nose-.05,.025);
    box(early ? body : carbon,tip+.144,.168,wing*s,.52,.198,.028);
    plate("front",s,tip+.144,.168,wing+.0145,.515,.193);
    for (const edge of [.64,.78]) {
      box(carbon,tip+.159,.159,wing*edge*s,.29,.139,.012).rotation.z = .21;
    }
    box(early ? body : carbon,tip+.068,.106,wing*s,.47,.03,.074);
    box(carbon,axle+.16,.553,.098*s,.087,.578,.034).rotation.z = -.16;
    for(let i=0;i<3;i++) {
      box(carbon,axle+.05+i*.082,.502,.507*s,.024,.182,.014).rotation.z = -.25;
    }
    box(early ? body : carbon,axle+.225,.79,.51*s,.56,.44,.026,.012);
    plate("endplate",s,axle+.225,.79,.524,.554,.434);
  }
  // The MP4-23 carried a raised bridge over the front wing.
  if (car.year === 2008) {
    const bridge = [-1,-.82,-.56,-.24,0,.24,.56,.82,1].map(u =>
      [u*wing,.342-.139*u*u,.013,.081,-(tip+.18+.09*u*u)]);
    add(shell(bridge),body).rotation.y = -pi/2;
    for (const s of sides) box(accent,tip+.23,.213,wing*.95*s,.145,.083,.023);
  }
  for(let i=0;i<blades;i++) {
    const t = i/(blades-1);
    // Each flap rises and sweeps back towards the endplates.
    const rows = [-1,-.87,-.55,-.3,-.14,0,.14,.3,.55,.87,1].map(u => {
      const edge = Math.abs(u);
      const rise = Math.sin(edge*pi*.83);
      return [u*wing, .072+t*.09+rise*(.024+.071*t), .009, .066,
        -(tip-.108+t*.332+edge*edge*.099)];
    });
    const material = i === 0 || ferrari || (!early && i !== blades-1) ? carbon : accent;
    add(shell(rows),material).rotation.y = -pi/2;
  }
  box(early ? accent : carbon,axle+.194,.84,0,.39,.045,1.01).rotation.z = .24;
  box(early ? accent : carbon,axle+.393,.956,0,.203,.035,1.01).rotation.z = .52;
  const flap = add(new T.PlaneGeometry(1,.195),panels.rear,axle+.383,.973,0);
  panels.rear.roughness = .59;
  panels.rear.envMapIntensity = .4;
  flap.rotation.z = .52;
  flap.rotateX(-pi/2);
  flap.rotateZ(-pi/2);
  add(new T.CylinderGeometry(.067,.067,.31,32,1,true),alloy,axle+.087,.417,0).rotation.z = Math.PI/2;
  add(new T.CircleGeometry(.064,32),black,axle+.24,.417,0).rotation.y = Math.PI/2;
  if (car.year >= 2014 && !ferrari) {
    box(carbon,axle+.26,1.012,0,.204,.028,.048).rotation.z = .16;
  }
  box(carbon,axle+.141,.377,0,.225,.034,1.01).rotation.z = .21;
  box(carbon,axle,.156,0,.625,.066,.99).rotation.z = .18;
  for(let i=-3;i<=3;i++) box(carbon,axle+.18,.144,i*.15,.31,.143,.013);
  box(paint("#ff1111"),axle+.35,.246,0,.034,.093,.095);
  const shadow = graphic(ctx => {
    const gradient = ctx.createRadialGradient(0,0,50,0,0,254);
    gradient.addColorStop(0,"#000");
    gradient.addColorStop(.68,"#000b");
    gradient.addColorStop(1,"#0000");
    ctx.fillStyle = gradient;
    ctx.fillRect(-256,-256,512,512);
  });
  add(new T.PlaneGeometry(6.3,2.7),shadow,0,-.004,0).rotation.x = -pi/2;
  for (const x of [-axle,axle]) for (const s of sides) {
    add(new T.PlaneGeometry(.86,.61),shadow,x,0,s*track).rotation.x = -pi/2;
  }
  return root;
}
