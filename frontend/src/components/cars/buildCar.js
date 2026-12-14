import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { livery } from "./livery.js";
import { carbonFibre, mapFibre, racingRubber } from "./surfaces.js";
import { bodyProfile } from "./bodyProfiles.js";
import { models } from "./models.js";

const pi = Math.PI;
const sides = [-1, 1];

// Loft rounded cross sections along the wheelbase. Each row is x, centre height,
// half-height, half-width and lateral offset from the centreline.
function shell(sectionsIn, projection) {
  // Interpolate the cross sections with cubic Hermite curves. Keep x linear
  // so the short sections at the intakes never fold back on themselves.
  const rows = [];
  sectionsIn.forEach((a,i) => {
    rows.push(a);
    const b = sectionsIn[i+1];
    if (!b) return;
    const prev = sectionsIn[i-1] || a, next = sectionsIn[i+2] || b;
    const dx = b[0]-a[0];
    for (let segment=1;segment<5;segment++) {
      const t = segment/5;
      rows.push(a.map((v,j) => {
        const m = dx*(b[j]-prev[j])/(b[0]-prev[0]);
        const n = dx*(next[j]-a[j])/(next[0]-a[0]);
        return v+(b[j]-v)*t*t*(3-2*t)+t*(1-t)*((1-t)*m-t*n);
      }));
    }
  });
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
  const uv = [], occlusion = [];
  const [start,end,bottom,top,side] = projection;
  const sections = new Map(rows.map(([x,y,h]) => [Math.fround(x),{y,h}]));
  for (let i=0; i<pos.count; i+=3) {
    // Split on a fixed longitude so both triangles of a quad always
    // sample the same part of the paint atlas, even on a taper.
    const band = faces[i] % (n/2);
    const flank = side === "nose" && band >= 5 && band < 15;
    const far = side && side !== "nose" ? side < 0 : pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2)<0;
    for (let j=i; j<i+3; j++) {
      const x = (pos.getX(j)-start)/(end-start);
      const section = sections.get(pos.getX(j));
      // Bend the artwork down with the shoulder instead of smearing it
      // across the spine as the sidepods and engine cover taper.
      const y = side === "nose" ? 0 : side
        ? .5 + (pos.getY(j)-section.y)/(2*section.h)
        : (pos.getY(j)-bottom)/(Math.min(top,section.y+section.h)-bottom);
      const depth = T.MathUtils.clamp((pos.getY(j)-section.y)/section.h,-1,1);
      const light = .56+.44*T.MathUtils.smoothstep(depth,-1,.22);
      occlusion.push(light,light,light);
      if (flank) {
        const u = T.MathUtils.clamp((pos.getX(j)-start)/(-.37-start),.002,.998);
        uv.push(.5+u*.5, (far ? 0 : .5)+T.MathUtils.clamp(pos.getY(j)/.64,.002,.998)*.5);
      } else if (side === "nose") uv.push(.25+pos.getZ(j)/1.24,T.MathUtils.clamp(x,0,1));
      else uv.push(x,((far ? 0 : 1)+T.MathUtils.clamp(y,.002,.998))/2);
    }
  }
  surface.setAttribute("color",new T.Float32BufferAttribute(occlusion,3));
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

export function buildCar(car, { panel = livery, decal = graphic } = {}) {
  const { base, trim, axle, track, wing, nose, blades } = models[car.id];
  const early = car.year < 2010, ferrari = car.year === 2025;
  const radius = ferrari ? .36 : .33;
  const root = new T.Group();
  const paint = (color, metalness = .42, roughness = .29) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const body = paint(base, ferrari ? .35 : .74, .2);
  const accent = paint(trim, .26);
  const carbon = carbonFibre();
  const rubber = racingRubber();
  const black = paint("#06070a", .1, .55);
  const alloy = paint("#9da5ad", .8);
  const gold = paint("#d29949", .7);
  const add = (geo, mat, x=0, y=0, z=0) => {
    if (mat === carbon) mapFibre(geo);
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
    panels[part] = panel(car,part,early ? .68 : ferrari ? .2 : .39);
  }
  function plate(part,s,x,y,z,w,h) {
    const outline = new T.Shape();
    if (part === "front") {
      outline.moveTo(0,.06);
      outline.quadraticCurveTo(.02,.66,.22,.83);
      outline.bezierCurveTo(.45,1,.76,.8,.99,1);
      outline.lineTo(.95,.3);
      outline.lineTo(.72,.08);
    } else {
      outline.moveTo(0,.24);
      outline.lineTo(.04,.79);
      outline.quadraticCurveTo(.05,.99,.22,.99);
      outline.lineTo(1,1);
      outline.lineTo(.91,.36);
      outline.lineTo(early ? .82 : .73,.04);
      outline.lineTo(.21,0);
    }
    outline.closePath();
    const skin = new T.ShapeGeometry(outline);
    const uv = skin.attributes.uv;
    for (let i=0;i<uv.count;i++) {
      uv.setY(i,(uv.getY(i)+(s>0 ? 1 : 0))/2);
    }
    const panel = new T.ExtrudeGeometry(outline,{depth:.012,bevelEnabled:false});
    panel.scale(w,h,1);
    skin.scale(w,h,1);
    if (s<0) skin.setIndex(Array.from(skin.index.array).reverse());
    add(panel,early ? body : carbon,x-w/2,y-h/2,z*s-.006);
    add(skin,panels[part],x-w/2,y-h/2,(z+.0065)*s);
  }
  const tyreColor = {2014:"#1682ec",2018:"#fcdf24",2019:"#ff2636",2020:"#ffdb32",2025:"#f7f6e9"}[car.year];
  const scarlet = paint("#aa0015",.35);
  const turquoise = paint("#00b5af",.24);
  // Floor, monocoque, tapered nose and airbox.
  const tip = -axle - .76;
  const floor = paint("#08090b",.03,.93);
  floor.envMapIntensity = .25;
  add(shell([[-.93,.085,.025,.23],[-.48,.085,.025,track*.73],
    [-.27,.085,.025,track*.93],[axle-.37,.085,.025,track*.83],
    [axle+.16,.085,.025,.49]]),floor);
  const shape = bodyProfile(car.id,models[car.id]);
  add(shell(shape.nose,[tip,-.68,0,1,"nose"]),panels.nose);
  add(shell(shape.cover,[.04,axle+.043,.25,.965]),panels.cover);
  if (car.year >= 2018) {
    // A narrow fin continues the engine cover above the exhaust.
    const fin = new T.Shape();
    fin.moveTo(.22,.944);
    fin.lineTo(car.year === 2018 ? .72 : 1.036,car.year === 2018 ? .85 : .934);
    fin.lineTo(axle-.112,.558);
    fin.lineTo(axle-.15,.428);
    fin.lineTo(.24,.654);
    fin.closePath();
    const blade = new T.ExtrudeGeometry(fin,{depth:.009,bevelEnabled:false});
    add(blade,ferrari ? body : carbon,0,0,-.0045);
  }
  const intake = add(new T.TorusGeometry(.102,.016,10,48),body,.041,.785,0);
  intake.rotation.y = -pi/2;
  intake.scale.x = early ? .95 : 1.35;
  const throat = add(new T.CircleGeometry(.099,48),black,.038,.785,0);
  throat.scale.x = intake.scale.x;
  throat.rotation.y = -pi/2;
  box(carbon,.03,.785,0,.015,.18,.012);
  box(carbon,.21,.989,0,.052,.075,.05);
  box(ferrari || car.year === 2007 ? paint("#faff11") : early ? accent : carbon,.205,1.041,0,.08,.051,.31,.024);
  if (early) pipe(accent,.009,...shape.cover.slice(1,-2).map(([x,y,h])=>[x,y+h,0]));
  // An unoccupied cockpit displays the steering wheel and head restraints.
  const cockpit = add(new T.SphereGeometry(1,48,20),black,-.244,.546,0);
  cockpit.scale.set(.335,.077,.227);
  box(carbon,-.042,.625,0,.11,.168,.31,.048).rotation.z = -.21;
  const harness = paint("#9c1d19",.1,.59);
  for(const s of sides) {
    pipe(body,.033,[-.58,.566,.19*s],[-.38,.594,.232*s],[-.05,.61,.214*s],[.117,.67,.16*s]);
    box(black,-.13,.617,.176*s,.235,.077,.077,.035);
    box(carbon,-.441,.637,.107*s,.036,.103,.036,.017);
    box(harness,-.122,.623,.077*s,.14,.012,.038).rotation.z = .24;
  }
  box(carbon,-.445,.636,0,.041,.085,.21,.016);
  box(black,-.421,.649,0,.009,.052,.095);
  for (let j=0;j<8;j++) box(j<5 ? turquoise : scarlet,-.419,.679,(j-3.5)*.012,.005,.006,.008);
  for(const x of [-.93,-.865]) pipe(black,.004,[x,.6,0],[x+.02,.72,0]);
  if (car.year >= 2018) {
    const halo = ferrari ? body : carbon;
    pipe(halo,.025,[.08,.615,-.24],[-.32,.765,-.25],[-.56,.79,0],[-.32,.765,.25],[.08,.615,.24]);
    pipe(halo,.021,[-.56,.79,0],[-.6,.48,0]);
  }

  // Wheel faces are shared by all four tyres.
  const sidewall = decal(ctx => {
    for (const r of [144,155,166,173,218,235]) {
      ctx.strokeStyle = "#9493984a";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0,0,r,0,2*pi);
      ctx.stroke();
    }
    ctx.strokeStyle = early ? "#ececec" : tyreColor;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 9;
    if (!early) {
      ctx.beginPath();
      for (const start of [0,pi]) { ctx.moveTo(227*Math.cos(start-.74),227*Math.sin(start-.74)); ctx.arc(0,0,227,start-.74,start+.74); }
      ctx.stroke();
    }
    ctx.fillStyle = "#bababa";
    ctx.save();
    ctx.font = "bold 9px monospace";
    ctx.fillText(early ? "RACING" : "P ZERO",-19,-153);
    for (let i=0;i<27;i++) ctx.fillRect(-27+i*2,147,i%3===0 ? 1.7 : 1,8);
    ctx.restore();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.font = "italic 900 35px Arial";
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
    const half = width/2;
    const shoulder = [[rim,half],[radius-.058,half+.001],[radius-.032,half-.003],
      [radius-.017,half-.008],[radius-.006,half-.018],[radius-.001,half-.028],[radius,half-.038]];
    const profile = shoulder.map(([r,y])=>[r,-y]);
    const grooves = early ? [-.09,-.03,.03,.09] : car.year === 2014 ? Array.from({length:9},(_,i)=>(i-4)*.027) : [];
    for(const y of grooves) {
      if (Math.abs(y) > half-.045) continue;
      profile.push([radius,y-.006],[radius-.008,y-.003],[radius-.008,y+.003],[radius,y+.006]);
    }
    profile.push(...shoulder.reverse(),[rim,-half]);
    const tyre = new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),96);
    const { position, uv } = tyre.attributes;
    for(let i=0;i<position.count;i++) {
      // The lathe axis becomes the axle. Flatten the patch carrying the load.
      const height = radius-position.getZ(i);
      const load = 1-T.MathUtils.smoothstep(height,0,.065);
      position.setZ(i,Math.min(radius,position.getZ(i)+.009*load));
      const lateral = position.getY(i);
      uv.setY(i,.5+lateral/width);
      position.setY(i,lateral*(1+.039*load));
    }
    tyre.computeVertexNormals();
    add(tyre,rubber,x,radius,z).rotation.x = pi/2;
    const disc = (r,d,mat,offset) => {
      add(new T.CylinderGeometry(r,r,d,48),mat,x,radius,face+s*offset).rotation.x = pi/2;
    };
    // Open barrel and inset rotor, with the caliper behind the spokes.
    const barrel = add(new T.CylinderGeometry(rim,rim,width,48,1,true),carbon,x,radius,z);
    barrel.rotation.x = pi/2;
    disc(rim,.025,black,-.106);
    box(scarlet,x+(x<0 ? .108 : -.108),radius,face-s*.054,.044,.129,.045,.018);
    disc(rim*.78,.019,alloy,-.075);
    disc(.058,.046,carbon,-.006);
    disc(.034,.04,alloy,.002);
    const hub = add(new T.CylinderGeometry(.025,.025,.04,12),gold,x,radius,face+s*.007);
    hub.rotation.x = pi/2;
    disc(.013,.009,black,.026);
    const spokes = early ? 12 : car.year===2018 ? 20 : 16;
    for(let i=0;i<spokes;i++) {
      const a = i*2*pi/spokes;
      box(early || car.year === 2018 ? alloy : carbon,x+Math.cos(a)*rim*.56,radius+Math.sin(a)*rim*.56,face-s*.006,
        rim*.85,early ? .016 : .011,.025,.003).rotation.z = a+(i%2 ? -.076 : .076);
    }
    if (ferrari || car.year === 2008) {
      disc(rim*.98,.012,ferrari ? scarlet : carbon,.01);
      for (const factor of [.62,.76,.91]) {
        add(new T.TorusGeometry(rim*factor,.002,6,48),black,x,radius,face+s*.016);
      }
    }
    add(new T.TorusGeometry(rim,.008,8,48),early ? alloy : ferrari ? black : turquoise,x,radius,face);
    const letters = add(new T.PlaneGeometry(radius*2,radius*2),sidewall,x,radius,face+s*.003);
    letters.rotation.y = s > 0 ? 0 : pi;
    letters.rotateZ(x<0 ? -.36*s : .53*s);
    if (ferrari) {
      disc(.096,.016,black,.022);
      disc(.034,.021,gold,.028);
    }
    for (let i=0;i<12;i++) {
      const a = i*pi/6;
      add(new T.CircleGeometry(.005,6),alloy,x+Math.sin(a)*rim*.86,
        radius+Math.cos(a)*rim*.86,face+s*.017).rotation.y = s>0 ? 0 : pi;
    }

  }

  for (const s of sides) {
    wheel(-axle,s,early ? .27 : .305);
    wheel(axle,s,early ? .33 : .395);
    for(const x of [-axle,axle]) {
      const front = x<0;
      for(const upper of [false,true]) for(const offset of [-.32,.43]) {
        const innerY = upper ? .424 : front ? .315 : .206;
        const outerY = upper ? .371 : .216;
        const arm = pipe(carbon,.015,[x+offset,innerY,.121*s],[x,outerY,(track-.115)*s]);
        // Flatten each tube about its own centreline into a wishbone blade.
        const points = arm.geometry.attributes.position;
        for(let i=0;i<points.count;i++) {
          const y = i<9 ? innerY : outerY;
          points.setY(i,y+(points.getY(i)-y)*.62);
        }
        arm.geometry.computeVertexNormals();
      }
      pipe(carbon,.012,[x+.13,.353,.13*s],[x-.04,.312,(track-.13)*s]);
    }
    // Upper and lower wishbones are joined by a diagonal pushrod.
    pipe(carbon,.017,[-axle+.224,.441,.139*s],[-axle-.036,.197,(track-.142)*s]);
    pipe(alloy,.007,[-axle+.058,.36,.15*s],[-axle+.062,.314,(track-.14)*s]);
    const podRows = shape.pod(s);
    add(shell(podRows,[-.39,axle-.25,.12,.59,s]),panels.pod);
    const [,inletY,inletH,inletW,inletZ] = podRows[0];
    const pod = Math.abs(inletZ);
    // Close the undercut into the centre tub and form a continuous shoulder.
    const shoulder = podRows.map(([x,y,h,w,z]) =>
      [x+.01, y-.015, h*.84, Math.abs(z)*.5, z*.55]);
    add(shell(shoulder),body);
    add(shell([[-.32,.19,.085,.133,.281*s],[-.08,.196,.124,.187,.307*s],
      [.35,.181,.106,.179,.298*s],[.89,.169,.075,.134,.241*s],
      [axle-.36,.129,.047,.075,.2*s]]),floor);
    // Brake ducts, floor fences and the vanes ahead of the sidepod inlet.
    for (const x of [-axle,axle]) box(carbon,x-.04,.318,(track-.19)*s,.184,.238,.092,.026);
    for(let i=0; i<(early ? 2 : ferrari ? 4 : 6); i++) {
      box(carbon,-.41+i*.041,.143,(.609+i*.021)*s,.178,.112,.012).rotation.y = -.31*s;
    }
    if (!ferrari) {
      box(carbon,-.41,.28,.621*s,.121,.316,.016).rotation.z = -.27;
      box(early ? body : turquoise,-.46,.423,.624*s,.107,.019,.023);
    }
    const duct = add(new T.SphereGeometry(1,32,16),black,-.395,inletY,inletZ);
    duct.scale.set(.018,inletH*.83,inletW*.95);
    pipe(carbon,.009,[-.393,inletY,inletZ-inletW*.94],[-.402,inletY+inletH*.76,inletZ-inletW*.63],
      [-.409,inletY+inletH*.88,inletZ],[-.402,inletY+inletH*.76,inletZ+inletW*.63],[-.393,inletY,inletZ+inletW*.94]);
    if (early) {
      const vane = [[-.31,.54,.014,.11,.52],[-.02,.604,.016,.148,.563],[.32,.595,.013,.158,.56],[.55,.522,.011,.112,.503]];
      add(shell(vane.map(([x,y,h,w,z])=>[x,y,h,w,z*s])),body);
      pipe(carbon,.012,[.35,.49,.56*s],[.37,.579,.569*s]);
      pipe(accent,.014,[-.312,.54,.611*s],[-.02,.603,.706*s],[.32,.597,.714*s],[.55,.521,.61*s]);
    } else if (!ferrari) {
      for(let i=0;i<4;i++) {
        const x = -.62+i*.066;
        pipe(carbon,.009,[x,.105,.424*s],[x+.019,.18,.508*s],[x+.064,.226,.687*s]);
      }
      pipe(turquoise,.012,[-.43,inletY+.088,pod*s],[-.45,inletY+.105,.716*s],[-.438,.366,.75*s],[-.34,.203,.74*s]);
    }
    if(ferrari) for(let k=0;k<8;k++) {
      box(black,.304+k*.035,.531-k*.01,.413*s,.014,.013,.132).rotation.y = -.16*s;
    }
    pipe(carbon,.012,[-.54,.505,.246*s],[-.49,.622,.52*s]);
    if (car.year >= 2018) pipe(carbon,.008,[-.448,.516,.385*s],[-.46,.61,.588*s]);
    box(body,-.49,.632,.549*s,.093,.067,.164,.03);
    box(alloy,-.443,.632,.549*s,.006,.04,.127,.003);
    box(carbon,.375,.112,track*.856*s,1.51,.042,.024);
    box(carbon,.325,.092,track*.825*s,1.43,.017,.102);
    box(carbon,tip+.119,nose*.56,.072*s,.12,nose-.05,.025);
    plate("front",s,tip+.14,.157,wing,.548,.225);
    for (const edge of [.64,.78]) {
      box(carbon,tip+.159,.159,wing*edge*s,.29,.139,.012).rotation.z = .21;
    }
    box(early ? body : carbon,tip+.097,.081,wing*s,.474,.014,.073);
    if (ferrari) {
      // Wheel wake deflectors rise from the inner face of each front wheel.
      const brow = new T.CylinderGeometry(radius+.049,radius+.049,.065,46,1,true,-.78,1.23);
      add(brow,carbon,-axle,radius,(track-.134)*s).rotation.x = -pi/2;
      pipe(carbon,.013,[-axle,.37,(track-.194)*s],[-axle,.643,(track-.181)*s],[-axle,.747,(track-.139)*s]);
    }
    box(carbon,axle+.16,.533,.098*s,.069,.542,.034).rotation.z = -.16;
    for(let i=0;i<3;i++) {
      box(carbon,axle+.05+i*.082,.502,.507*s,.024,.182,.014).rotation.z = -.25;
    }
    plate("endplate",s,axle+.225,.79,.507,.576,.462);
    for(let k=0;k<3;k++) {
      box(carbon,axle+.028,.705-k*.022,.516*s,.064,.008,.008).rotation.z = .26;
    }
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
    const branded = (early || ferrari) && i === blades-1;
    const material = branded ? panel(car,"flap",.24)
      : i === 0 || ferrari || (!early && i !== blades-1) ? carbon : accent;
    const foil = shell(rows);
    const p = foil.attributes.position;
    const artwork = [];
    for (let j=0;j<p.count;j++) {
      const u = Math.abs(p.getX(j)/wing);
      const chord = -p.getZ(j)-(tip-.108+t*.332+u*u*.099);
      p.setY(j,p.getY(j)+chord*(.17+.24*t));
      // Follow the swept chord so the lettering hugs both wing tips.
      if (branded) artwork.push(.5+.5*p.getX(j)/wing,.5+chord/.132);
    }
    if (branded) foil.setAttribute("uv",new T.Float32BufferAttribute(artwork,2));
    foil.computeVertexNormals();
    add(foil,material).rotation.y = -pi/2;
  }
  const rearBlade = [-1,-.86,-.56,0,.56,.86,1].map(u =>
    [.51*u,.804+.047*u*u,.024,.194,-axle-.194]);
  add(shell(rearBlade),early ? accent : carbon).rotation.y = -pi/2;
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
  const shadow = decal(ctx => {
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
  for (const part of root.children) if (part.material === shadow) part.name = "fallback-shadow";
  return root;
}
