import { cockpit, seatWell } from "./cockpit.js";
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
  const n = projection ? 64 : 40;
  const pod = typeof projection?.[4] === "number";
  const cover = projection && !projection[4];
  const exponent = pod ? .43 : cover ? .78 : projection ? .51 : .68;
  const round = v => Math.sign(v)*Math.abs(v)**exponent;
  rows.forEach(([x, y, h, w, z = 0], i) => {
    for (let j = 0; j < n; j++) {
      const angle = j * 2 * pi / n;
      const latitude = round(Math.cos(angle));
      const py = y+h*latitude;
      // Tuck the base of the sidepod in below the shoulder and widen the
      // base of the engine cover where it runs into the cooling channels.
      const waist = 1-T.MathUtils.smoothstep(latitude,-1,.42);
      const section = pod ? 1-.39*waist : cover ? .73+.96*waist : 1;
      const pz = z+w*round(Math.sin(angle))*section;
      const inset = projection?.[4] === "nose" ? seatWell(x,py,pz) : 0;
      points.push(x,py-inset*.24,pz);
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
    const flank = side === "nose" && band >= n/8 && band < 3*n/8;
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
      const lining = side === "nose" ? seatWell(pos.getX(j),.55,pos.getZ(j)) : 0;
      const light = (.56+.44*T.MathUtils.smoothstep(depth,-1,.22))*(1-.99*lining);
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
  const narrow = car.year === 2014;
  const radius = ferrari ? .36 : early ? .33 : narrow ? .33 : .335;
  const frontWidth = early ? .27 : narrow ? .245 : .305;
  const rearWidth = early ? .325 : narrow ? .325 : .405;
  const modern = !ferrari && car.year >= 2018;
  const rearTrack = early ? .734 : narrow ? .737 : .7975;
  const root = new T.Group();
  const paint = (color, metalness = .42, roughness = .29) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const body = paint(base, early ? .92 : modern && car.year!==2020 ? .68 : .09, early ? .19 : ferrari ? .49 : .32);
  const accent = paint(trim, .26);
  const carbon = carbonFibre();
  const rubber = racingRubber(narrow);
  const black = paint("#06070a", .1, .55);
  const alloy = paint("#9da5ad", .8);
  const gold = paint("#d29949", .7);
  const graphite = paint("#555860",.78,.34);
  const magnesium = paint(early ? "#aab0b5" : car.year===2018 ? "#83898c" : "#494d52",.81,.26);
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
  if(ferrari) panels.sill=panel(car,"sill",.08);
  function plate(part,s,x,y,z,w,h) {
    const outline = new T.Shape();
    if (part === "front" && ferrari) {
      outline.moveTo(0,.145);
      outline.bezierCurveTo(.066,.72,.37,.99,.95,.94);
      outline.lineTo(.83,.18);
      outline.quadraticCurveTo(.4,.025,0,.145);
    } else if(part==="endplate" && ferrari) {
      outline.moveTo(.01,.115);
      outline.bezierCurveTo(.07,.78,.15,1,.396,1);
      outline.lineTo(.994,.998);
      outline.lineTo(.936,.631);
      outline.bezierCurveTo(.686,.614,.733,.08,.506,.04);
      outline.lineTo(.1,.064);
    } else if (part === "front") {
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
  const shape = bodyProfile(car.id,models[car.id]);
  const tip = shape.nose[0][0];
  const floor = paint("#111316",.84,.85);
  floor.envMapIntensity = .25;
  add(shell([[-.976,.057,.019,.143],[-.55,.057,.019,track*.64],
    [-.32,.057,.019,track*.934],[axle-.48,.057,.019,track*.932],
    [axle-.292,.063,.022,.498],[axle+.16,.086,.026,.49]]),floor);
  add(shell(shape.nose,[tip,-.68,0,1,"nose"]),panels.nose);
  // Lower tub flows into the leading splitter beneath the driver.
  add(shell([[-1.042,.269,.052,.109],[-.872,.234,.111,.136],
    [-.642,.181,.122,.201],[-.443,.163,.119,.248],[.065,.154,.107,.248]]),carbon);
  const coverStart = root.children.length;
  add(shell([[.294,.304,.164,.217],[.553,.313,.186,.268],
    [1.016,.284,.163,.204],[axle-.115,.256,.11,.139],[axle+.243,.25,.081,.093]]),carbon);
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
  function removableSince(index) {
    for(const part of root.children.slice(index)) part.name = "bodywork";
  }
  removableSince(coverStart);
  // Curved roll-hoop inlet with a recessed throat and separated air channels.
  const inlet = new T.Shape();
  const width = modern ? .158 : early ? .088 : .107;
  function port(path,w,h) {
    path.moveTo(0,h);
    path.bezierCurveTo(w*.96,h,w*1.18,h*.55,w*.79,-h*.54);
    path.bezierCurveTo(w*.64,-h*1.07,-w*.64,-h*1.07,-w*.79,-h*.54);
    path.bezierCurveTo(-w*1.18,h*.55,-w*.96,h,0,h);
  }
  port(inlet,width,.119);
  const hole = new T.Shape();
  port(hole,width-.014,.103);
  inlet.holes.push(hole);
  const roll = new T.ExtrudeGeometry(inlet,{depth:.105,bevelThickness:.004,bevelSize:.003,bevelSegments:3});
  add(roll,car.year===2020 ? scarlet : body,.083,.791,0).rotation.y=-pi/2;
  add(new T.ShapeGeometry(hole),black,.041,.791,0).rotation.y=-pi/2;
  if(modern) for(const s of sides) box(carbon,.01,.791,.061*s,.062,.185,.009).rotation.x=-.18*s;
  // Fair the roll hoop into the spine, with a carbon camera bracket.
  add(shell([[-.008,.893,.014,.038],[.047,.894,.033,.086],
    [.104,.897,.046,.104],[.197,.894,.058,.104],[.34,.862,.052,.09]]),body).name="bodywork";
  box(carbon,.14,.951,0,.054,.088,.057);
  box(ferrari || car.year === 2007 ? paint("#faff11") : early ? accent : carbon,.139,1.004,0,.081,.047,.301,.023);
  if (early) pipe(accent,.009,...shape.cover.slice(1,-2).map(([x,y,h])=>[x,y+h,0])).name="bodywork";
  cockpit(car.year,{decal,box,pipe,add,paint,body,carbon,black,alloy,scarlet,turquoise});

  // Wheel faces are shared by all four tyres.
  const sidewall = decal(ctx => {
    for (const r of [144,155,166,173,218,235]) {
      ctx.strokeStyle = "#9493984a";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0,0,r,0,2*pi);
      ctx.stroke();
    }
    // Moulded sidewall with a faint bead, inspection marks and worn ink.
    const side = ctx.createRadialGradient(0,0,ferrari ? 168 : 135,0,0,238);
    side.addColorStop(0,"#0304057a");
    side.addColorStop(.23,"#93918c16");
    side.addColorStop(.74,"#4947451c");
    side.addColorStop(1,"#090a0b60");
    ctx.beginPath();
    ctx.arc(0,0,235,0,2*pi);
    ctx.arc(0,0,ferrari ? 168 : 133,0,2*pi,true);
    ctx.fillStyle=side;
    ctx.fill();
    const ink = early ? "#d6d5d1" : tyreColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = ferrari ? 6 : 7;
    if (!early) {
      for(const start of [0,pi]) {
        ctx.beginPath();
        ctx.arc(0,0,224,start-.79,start+.79);
        ctx.stroke();
      }
    }
    for(let i=0;i<88;i++) {
      ctx.rotate(pi/44);
      ctx.fillStyle=i%5===0 ? "#b8b5af50" : "#b8b5af24";
      ctx.fillRect(-.65,171,1.3,i%5===0 ? 6 : 3);
    }
    ctx.fillStyle = "#bababa";
    ctx.save();
    ctx.font = "bold 9px monospace";
    ctx.fillText(early ? "RACING" : narrow ? "WET" : "P ZERO",-19,-153);
    for (let i=0;i<27;i++) ctx.fillRect(-27+i*2,147,i%3===0 ? 1.7 : 1,8);
    ctx.restore();
    ctx.fillStyle = ink;
    ctx.font = "italic bold 36px sans-serif";
    ctx.textAlign = "center";
    for (const word of early ? ["BRIDGESTONE","POTENZA"] : ["PIRELLI",narrow ? "CINTURATO" : "P ZERO"]) {
      ctx.save();
      if(word==="PIRELLI") {
        ctx.beginPath();
        ctx.arc(0,0,217,-pi/2-.602,-pi/2+.58);
        ctx.strokeStyle=ink;
        ctx.lineWidth=5;
        ctx.stroke();
      }
      const width = ctx.measureText(word).width;
      const arc = word==="BRIDGESTONE" ? 1.68 : word==="CINTURATO" ? 1.51 : 1.22;
      ctx.rotate(-arc/2);
      for(const c of word) {
        const step=arc*ctx.measureText(c).width/width;
        ctx.rotate(step/2);
        ctx.save();
        ctx.scale(.94*arc*202/width,1);
        ctx.fillText(c,0,-186);
        ctx.restore();
        ctx.rotate(step/2);
      }
      ctx.restore();
      ctx.rotate(pi);
    }
  });
  function wheel(x,s,width) {
    const z = (x<0 ? track : rearTrack)*s, face = z+s*width/2;
    const rim = ferrari ? .2286 : .1651;
    const half = width/2;
    const shoulder = [[rim,half],[radius-.058,half+.001],[radius-.032,half-.003],
      [radius-.017,half-.008],[radius-.006,half-.018],[radius-.001,half-.028],[radius,half-.038]];
    const profile = shoulder.map(([r,y])=>[r,-y]);
    const grooves = early ? [-.081,-.027,.027,.081] : narrow ? [-.067,-.024,.024,.067] : [];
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
    disc(rim*.78,.019,graphite,-.075);
    for (const scale of [.51,.72]) {
      add(new T.TorusGeometry(rim*scale,.0015,5,56),alloy,x,radius,face-s*.065);
    }
    disc(.058,.046,carbon,-.006);
    disc(.034,.04,alloy,.002);
    const hub = add(new T.CylinderGeometry(.025,.025,.04,12),gold,x,radius,face+s*.007);
    hub.rotation.x = pi/2;
    disc(.013,.009,black,.026);
    // Machined lip, rotor vents and hollow centre lock.
    add(new T.TorusGeometry(rim*.81,.006,8,48),black,x,radius,face-s*.068);
    add(new T.TorusGeometry(.029,.0035,8,36),alloy,x,radius,face+s*.026);
    const spokes = early ? 12 : car.year===2018 ? 20 : 16;
    for(let i=0;i<spokes;i++) {
      const a = i*2*pi/spokes;
      // Paired, dished spokes with a broad forging at the hub and a
      // narrow waist. Each pair flares back into the outer rim.
      const spread = i%2 ? 1 : -1;
      const web = early ? .01 : .006;
      const spoke = shell([
        [.038,spread*.008,web*1.35,.012,s*.004],
        [.059,spread*.008,web,.013,s*.002],
        [rim*.71,spread*.004,web*.62,.009,-s*.011],
        [rim*.94,-spread*.004,web*.86,.011,-s*.009],
        [rim,-spread*.006,web*1.4,.013,-s*.006],
      ]);
      add(spoke,magnesium,x,radius,face).rotation.z = a;
    }
    add(new T.TorusGeometry(rim-.006,.005,8,64),magnesium,x,radius,face-s*.004);
    if (car.year === 2008 && x < 0) {
      // Cut-out brake cooling port in the stationary front fairing.
      const shield = new T.RingGeometry(.045,rim-.005,64,1,.42,pi*1.68);
      add(shield,carbon,x,radius,face+s*.012).rotation.y=s>0 ? 0 : pi;
      disc(.053,.013,carbon,.013);
    } else if (ferrari || car.year === 2008) {
      disc(rim*.98,.012,carbon,.01);
      if (ferrari) {
        // Black outer lip, recessed red face and central lock.
        disc(rim*.827,.009,scarlet,.016);
        add(new T.TorusGeometry(.095,.004,8,56),gold,x,radius,face+s*.021);
        for (const a of [.08,1.42,1.65,3.05,3.23,4.65,4.88,6.16]) {
          add(new T.CircleGeometry(.011,12),black,x+.166*Math.cos(a),radius+.166*Math.sin(a),
            face+s*.021).rotation.y=s>0 ? 0 : pi;
        }
      } else for (const factor of [.62,.76,.91]) {
        add(new T.TorusGeometry(rim*factor,.002,6,48),black,x,radius,face+s*.016);
      }
    }
    add(new T.TorusGeometry(rim,.005,8,64),early ? alloy : ferrari ? black : turquoise,x,radius,face);
    add(new T.TorusGeometry(rim+.011,.003,6,64),rubber,x,radius,face);
    add(new T.TorusGeometry(radius-.035,.0016,6,80),rubber,x,radius,face-s*.003);
    const letters = add(new T.PlaneGeometry(radius*2,radius*2),sidewall,x,radius,face+s*.003);
    letters.rotation.y = s > 0 ? 0 : pi;
    letters.rotateZ(x<0 ? -.36*s : .53*s);
    if (ferrari) {
      disc(.09,.016,black,.025);
      disc(.033,.019,alloy,.028);
      disc(.022,.009,gold,.04);
      disc(.012,.011,black,.042);
    }
    if(!ferrari) for (let i=0;i<12;i++) {
      const a = i*pi/6;
      add(new T.CircleGeometry(.0035,6),alloy,x+Math.sin(a)*.047,
        radius+Math.cos(a)*.047,face+s*(car.year===2008 ? .020 : .0175)).rotation.y = s>0 ? 0 : pi;
    }

  }

  for (const s of sides) {
    wheel(-axle,s,frontWidth);
    wheel(axle,s,rearWidth);
    for(const x of [-axle,axle]) {
      const front = x<0;
      const pickup=(front ? track-frontWidth/2 : rearTrack-rearWidth/2)-.019;
      const raised=modern && (front || car.year===2018);
      if (raised) pipe(carbon,.026,[x,.33,pickup*s],[x-.021,.509,pickup*s]);
      for(const upper of [false,true]) for(const offset of [-.32,.397]) {
        const innerY = upper ? (raised ? .51 : .438) : front ? .294 : .206;
        const outerY = upper ? (raised ? .51 : .389) : .207;
        const swept = !front && car.year===2020 && !upper;
        const anchor = swept ? .072+offset*.56 : offset;
        // Sweep a tapered aerofoil along the suspension arm. The chord
        // lies fore/aft even when the two mounting points differ in height.
        const stations=[.08,.16,.31,.62,.89,1].map(t=>[
          (.063+(pickup-.063)*t)*s,innerY+t*(outerY-innerY),
          .0115-.003*t, (front ? .048 : .041)-.017*t,-x-anchor*(1-t)
        ]);
        add(shell(s>0 ? stations : stations.reverse()),carbon).rotation.y=-pi/2;
        const clevis=add(new T.SphereGeometry(1,16,8),carbon,x+anchor*.84,innerY,.154*s);
        clevis.scale.set(.068,.023,.044);
      }
      const pull = front ? ferrari : !early;
      pipe(carbon,.018,[x+(front ? .27 : -.223),pull ? .212 : .452,.084*s],
        [x-.027,pull ? .431 : .184,pickup*s]);
      pipe(alloy,.009,[x+.13,.353,.13*s],[x-.04,.312,pickup*s]);
      box(carbon,x-.019,.322,pickup*s,.176,.231,.09,.032);
      const duct = add(new T.SphereGeometry(1,24,12),carbon,x-.108,.324,pickup*s);
      duct.scale.set(.078,.107,.067);
      const aperture=add(new T.SphereGeometry(1,24,12),black,x-.158,.321,pickup*s);
      aperture.scale.set(.035,.081,.052);
      pipe(black,.006,[x+.04,.364,.12*s],[x-.027,.34,.442*s],[x-.065,.312,pickup*s]);
    }
    // Vertical turning vanes straddle the keel, ahead of the radiator.
    if(!ferrari) for(let j=0;j<(modern ? 4 : 2);j++) {
      const x=-.866+j*.086;
      const z=.222+j*.05;
      const vane=add(shell([[x,.205,.092,.005,s*z],[x+.036,.214,.132,.006,s*(z+.009)],
        [x+.132,.176,.115,.005,s*(z+.058)],[x+.184,.105,.047,.004,s*(z+.094)]]),carbon);
      vane.name="turning-vane";
    }
    const sideStart = root.children.length;
    const podRows = shape.pod(s);
    add(shell(podRows,[podRows[0][0],axle-.25,.12,.59,s]),panels.pod);
    const [mouth,inletY,inletH,inletW,inletZ] = podRows[0];
    const pod = Math.abs(inletZ);
    // Close the undercut into the centre tub and form a continuous shoulder.
    const shoulder = podRows.map(([x,y,h,w,z]) => {
      const inner = x<0 ? .226 : .026;
      return [x+.01,y-.015,h*.84,(Math.abs(z)-inner)*.5,(z+s*inner)*.5];
    });
    add(shell(shoulder),body);
    // Carbon undercut and radiator shroud extend down to the floor.
    add(shell([[mouth,.207,.12,.116,.293*s],[-.08,.192,.134,.222,.335*s],
      [.35,.167,.109,.219,.348*s],[.89,.153,.093,.173,.276*s],
      [axle-.26,.144,.079,.109,.194*s]]),floor);
    // Brake ducts, floor fences and the vanes ahead of the sidepod inlet.
    removableSince(sideStart);
    for(let i=0; i<(early ? 2 : ferrari ? 4 : 6); i++) {
      box(carbon,-.41+i*.041,.143,(.609+i*.021)*s,.178,.112,.012).rotation.y = -.31*s;
    }
    if (!ferrari) {
      box(carbon,-.41,.28,.621*s,.121,.316,.016).rotation.z = -.27;
      box(early ? body : turquoise,-.46,.423,.624*s,.107,.019,.023);
    }
    const ventsStart = root.children.length;
    const duct = add(new T.SphereGeometry(1,32,16),black,mouth-.012,inletY,inletZ);
    duct.scale.set(.029,inletH*.88,inletW*.96);
    const lip = ferrari ? body : carbon;
    pipe(lip,.009,[mouth-.012,inletY,inletZ-inletW*.95],
      [mouth-.018,inletY-inletH*.71,inletZ-inletW*.68],
      [mouth-.019,inletY-inletH*.91,inletZ],
      [mouth-.018,inletY-inletH*.71,inletZ+inletW*.68],
      [mouth-.012,inletY,inletZ+inletW*.95]);
    pipe(lip,.011,[mouth-.01,inletY,inletZ-inletW*.95],[mouth-.034,inletY+inletH*.77,inletZ-inletW*.69],
      [mouth-.049,inletY+inletH*.91,inletZ],[mouth-.034,inletY+inletH*.77,inletZ+inletW*.69],[mouth-.01,inletY,inletZ+inletW*.95]);
    if(ferrari || car.year===2020) {
      add(shell([[mouth-.084,inletY-inletH,.009,inletW*.85,inletZ],
        [mouth+.03,inletY-inletH,.016,inletW,inletZ]]),body);
    }
    if (early) {
      // Front pod splitter and the rising turnover at the outer corner.
      add(shell([[-.57,.091,.012,.079,.556*s],[-.4,.101,.015,.131,.56*s],
        [-.245,.13,.014,.102,.584*s],[-.105,.191,.012,.066,.58*s]]),body);
      pipe(accent,.007,[-.57,.091,.634*s],[-.4,.101,.692*s],[-.245,.13,.683*s],[-.105,.191,.646*s]);
      const chimney = [[.186,.535,.077,.06,.48*s],[.266,.596,.103,.069,.473*s],[.384,.638,.084,.064,.441*s]];
      add(shell(chimney),body);
      const opening = add(new T.SphereGeometry(1,24,12),black,.386,.644,.441*s);
      opening.scale.set(.009,.072,.052);
      for(let i=0;i<6;i++) box(black,.435+i*.043,.528-i*.018,.356*s,.019,.013,.144).rotation.z=-.29;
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
    if(ferrari) {
      // The curved carbon floor edge carries the row of technical partners.
      const sill = [[-.419,.125,.044,.024,.719],[-.32,.163,.093,.029,.739],
        [-.071,.144,.079,.034,.748],[.129,.104,.047,.023,.754],
        [.727,.101,.042,.026,.755],[1.119,.127,.068,.029,.737],[1.26,.103,.041,.016,.697]];
      add(shell(sill.map(([x,y,h,w,z])=>[x,y,h,w,z*s]),
        [-.419,1.26,0,1,s]),panels.sill);
      for(let k=0;k<8;k++) {
        box(black,.304+k*.035,.531-k*.01,.413*s,.014,.013,.132).rotation.y = -.16*s;
      }
    }
    removableSince(ventsStart);
    pipe(carbon,.012,[-.54,.505,.246*s],[-.49,.622,.52*s]);
    if (car.year >= 2018) pipe(carbon,.008,[-.448,.516,.385*s],[-.46,.61,.588*s]);
    box(modern ? turquoise : body,-.49,.632,.549*s,.094,.053,.167,.019);
    box(alloy,-.443,.632,.549*s,.006,.04,.127,.003);
    // Sill and floor edge follow the taper back to the gearbox, closing the
    // daylight between the underside of the duct and the plank.
    add(shell([[mouth,.151,.086,.103,.408*s],[-.074,.149,.083,.158,.428*s],
      [.29,.139,.071,.153,.431*s],[.741,.124,.061,.136,.365*s],
      [axle-.34,.132,.072,.109,.258*s]]),floor).name="bodywork";
    const edgeLength = axle-.21;
    box(carbon,edgeLength/2-.32,.078,track*.918*s,edgeLength,.019,.014);
    pipe(carbon,.007,[-.337,.116,track*.846*s],[-.224,.094,track*.917*s],
      [axle-.641,.089,track*.917*s],[axle-.499,.113,track*.91*s]);
    box(carbon,edgeLength/2-.32,.063,track*.858*s,edgeLength,.016,.116);
    if(!early) for(let i=0;i<(ferrari ? 3 : 7);i++) {
      const fin=box(carbon,axle-.507-i*.047,.082,track*.868*s,.012,.02,.115,.003);
      fin.rotation.y=-.35*s;
    }
    if(narrow) {
      add(shell([[tip,.134,.065,.019,.123*s],[tip+.113,.164,.073,.023,.119*s],
        [tip+.255,.211,.041,.022,.106*s]]),body);
    } else if(ferrari) {
      add(shell([[tip,.111,.021,.009,.039*s],[tip+.073,.128,.046,.012,.052*s],
        [tip+.17,.154,.058,.011,.067*s]]),body);
    } else {
      add(shell([[tip+.018,nose*.6,nose*.31,.007,.052*s],
        [tip+.062,nose*.56,nose*.4,.013,.061*s],
        [tip+.163,nose*.61,nose*.46,.011,.071*s],
        [tip+.218,nose*.75,nose*.34,.006,.076*s]]),carbon);
    }
    if(modern) {
      add(shell([[tip+.148,.139,.01,.068,.051*s],[tip+.572,.185,.012,.142,.143*s],
        [-1.318,.214,.009,.135,.174*s],[-1.09,.277,.007,.085,.227*s]]),carbon);
    }
    // Curved footplate curls up into the wing tip. The underside continues
    // the mainplane instead of leaving a gap at the outer fence.
    const returnRows = [.79,.9,.96,.985,1].map(u=>[
      u*wing*s,.068+.04*((u-.79)/.21)**4,.007,.113,-(tip+.009+.067*u*u)]);
    add(shell(s>0 ? returnRows : returnRows.reverse()),carbon).rotation.y=-pi/2;
    plate("front",s,tip+.14,.157,wing,.548,.225);
    if(ferrari) {
      const fence = new T.Shape();
      fence.moveTo(0,0);
      fence.bezierCurveTo(.087,.215,.235,.189,.419,.211);
      fence.lineTo(.385,.041);
      fence.lineTo(.261,0);
      fence.closePath();
      const web=new T.ExtrudeGeometry(fence,{depth:.008,bevelEnabled:false});
      add(web,body,tip-.101,.086,.758*s-.004);
    }
    if(car.year<=2018) for (const edge of [.64,.78]) {
      const fence = shell([
        [tip+.018,.126,.012,.004,wing*edge*s],
        [tip+.086,.151,.054,.005,(wing*edge+.005)*s],
        [tip+.212,.175,.061,.005,(wing*edge+.024)*s],
        [tip+.302,.202,.046,.004,(wing*edge+.052)*s],
      ]);
      add(fence,carbon);
    }
    box(early ? body : carbon,tip+.097,.081,wing*s,.474,.014,.073);
    if (ferrari) {
      // Wheel wake deflectors rise from the inner face of each front wheel.
      const brow = new T.CylinderGeometry(radius+.049,radius+.049,.065,46,1,true,-.78,1.23);
      add(brow,carbon,-axle,radius,(track-.134)*s).rotation.x = -pi/2;
      pipe(carbon,.013,[-axle,.37,(track-.194)*s],[-axle,.643,(track-.181)*s],[-axle,.747,(track-.139)*s]);
    }
    if(modern) {
      pipe(carbon,.018,[axle+.18,.313,.111*s],[axle+.152,.492,.085*s],[axle+.162,.568,0]);
    } else box(carbon,axle+.16,.533,.098*s,.069,.542,.034).rotation.z = -.16;
    if (!ferrari) for(let i=0;i<3;i++) {
      box(carbon,axle+.05+i*.082,.502,.507*s,.024,.182,.014).rotation.z = -.25;
    }
    plate("endplate",s,axle+.225,.79,.507,.576,.462);
    if(!ferrari) for(let k=0;k<3;k++) {
      box(carbon,axle+.028,.705-k*.022,.516*s,.064,.008,.008).rotation.z = .26;
    }
  }
  if (modern) box(carbon,axle+.18,.684,0,.091,.264,.028).rotation.z=-.19;
  // The MP4-23 carried a raised bridge over the front wing.
  if (car.year === 2008) {
    const bridge = [-1,-.82,-.56,-.24,0,.24,.56,.82,1].map(u =>
      [u*wing,.342-.139*u*u,.013,.081,-(tip+.18+.09*u*u)]);
    add(shell(bridge),body).rotation.y = -pi/2;
    for (const s of sides) box(accent,tip+.23,.213,wing*.95*s,.145,.083,.023);
  }
  const splitWing = narrow || modern;
  const flapPaint = early || ferrari || car.year>=2019 ? panel(car,"flap",.22) : null;
  const sweep = ferrari ? .182 : modern ? .137 : .079;
  const wingX = (u,t) => tip-.108+t*(early ? .294 : .332)+sweep*u*u;
  const wingY = (u,t) => {
    const rise=Math.sin(Math.abs(u)*pi*.83);
    const crown=ferrari ? .047*(1-Math.abs(u)) : 0;
    const mount = ferrari ? 1-T.MathUtils.smoothstep(Math.abs(u),.05,.235) : 0;
    return .061+crown+t*(.099-.075*mount)+rise*(.019+.065*t)-mount*.024;
  };
  for(let i=0;i<blades;i++) {
    const t=i/(blades-1);
    const split = splitWing && i>0;
    for(const s of split ? sides : [1]) {
      const span = split ? [.247+t*.014,.308,.412,.563,.76,.888,.97,1].map(u=>u*s).sort((a,b)=>a-b)
        : [-1,-.87,-.55,-.3,-.14,0,.14,.3,.55,.87,1];
      const rows=span.map(u=>{
        const point=split && Math.abs(u)<.28;
        return [u*wing,wingY(u,t),point ? .004 : .008,point ? .036 : i===0 ? .1 : early ? .083 : .069,-wingX(u,t)];
      });
      const foil=shell(rows);
      const p=foil.attributes.position, uv=[];
      const branded = flapPaint && i===blades-1;
      for(let j=0;j<p.count;j++) {
        const u=p.getX(j)/wing;
        const chord=-p.getZ(j)-wingX(u,t);
        // A rounded leading edge blends into a thin, upturned trailing edge.
        const halfChord = i===0 ? .1 : early ? .083 : .069;
        const curve = chord/halfChord;
        p.setY(j,p.getY(j)+chord*(.18+.26*t)+.009*(curve*curve-1));
        if(branded) uv.push(.5+.5*u,.5+chord/.138);
      }
      if(branded) foil.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      foil.computeVertexNormals();
      const material=branded ? flapPaint : early && i>0 ? accent
        : splitWing && i>0 && i===blades-2 ? turquoise : carbon;
      add(foil,material).rotation.y=-pi/2;
    }
  }
  for(const s of sides) {
    if(narrow || car.year===2018) {
      const elements=car.year===2018 ? 3 : 2;
      for(let j=0;j<elements;j++) {
        const flap=[.562,.644,.76,.879,.989].map(u=>
          [s*wing*u,.183+j*.038+.036*Math.cos((u-.57)*5),.006,.058,-(tip+.026+j*.065+.119*u*u)]);
        add(shell(s>0 ? flap : flap.reverse()),j===elements-1 ? turquoise : carbon).rotation.y=-pi/2;
      }
      for(const r of [.58,.85]) box(carbon,tip+.138,.191,s*r*wing,.148,.136,.009);
    }
    if(ferrari) {
      for(let j=0;j<3;j++) {
        const t=(j+1)/3;
        pipe(carbon,.009,[wingX(.83,t),wingY(.83,t),.83*s],
          [wingX(.94,t),wingY(.94,t)-.008,.94*s],[wingX(.97,t),.175,.982*s]);
      }
      // Radiused return from the rear mainplane into each endplate.
      pipe(carbon,.028,[axle+.181,.805,.361*s],[axle+.18,.828,.46*s],
        [axle+.18,.885,.494*s],[axle+.18,.974,.497*s]);
    }
    for(const u of [.395,.791]) for(let j=1;j<blades;j++) {
      const t=j/(blades-1), last=(j-1)/(blades-1);
      pipe(carbon,.004,[wingX(u,last)+.033,wingY(u,last),u*wing*s],
        [wingX(u,t)-.03,wingY(u,t),u*wing*s]);
    }
  }
  const rearBlade = [-1,-.86,-.56,0,.56,.86,1].map(u =>
    [.51*u,.804+.047*u*u,.024,.194,-axle-.194]);
  add(shell(rearBlade),early ? accent : carbon).rotation.y = -pi/2;
  // Follow the flap skin with a cambered section and a narrow trailing lip.
  const upper = [-1,-.89,-.58,0,.58,.89,1].map(u=>
    [u*.505,.955,.014,.113,-axle-.393]);
  const upperFoil = shell(upper);
  const vertices = upperFoil.attributes.position;
  for(let i=0;i<vertices.count;i++) {
    const chord = -vertices.getZ(i)-axle-.393;
    vertices.setY(i,vertices.getY(i)+chord*.57+.006*(chord/.113)**2);
  }
  upperFoil.computeVertexNormals();
  add(upperFoil,early ? accent : carbon).rotation.y=-pi/2;
  box(carbon,axle+.501,1.025,0,.009,.017,1.011,.003);
  const flap = add(new T.PlaneGeometry(1,.195),panels.rear,axle+.383,.973,0);
  panels.rear.roughness = .59;
  panels.rear.envMapIntensity = .4;
  flap.rotation.z = .52;
  flap.rotateX(-pi/2);
  flap.rotateZ(-pi/2);
  if (early) {
    for(const s of sides) {
      const z=(car.year===2007 ? .23 : .192)*s;
      const fairing = add(shell([[.75,.352,.093,.137,z],[.966,.363,.112,.128,z],
        [1.13,.396,.09,.093,z],[1.229,.353,.041,.068,z]]),body);
      fairing.name="bodywork";
      const outlet = add(new T.CylinderGeometry(.041,.046,.127,32,1,true),alloy,1.134,.45,z);
      outlet.rotation.z=-.956;
      const bore=add(new T.CircleGeometry(.04,32),black,1.18,.482,z);
      bore.rotation.y=pi/2;
      bore.rotateX(-.616);
    }
  } else {
    add(new T.CylinderGeometry(.064,.064,.31,32,1,true),alloy,axle+.087,.417,0).rotation.z = pi/2;
    add(new T.CircleGeometry(.063,32),black,axle+.183,.417,0).rotation.y = pi/2;
    if (modern) for(const s of sides)
      add(new T.CylinderGeometry(.021,.021,.254,24,1,true),alloy,axle+.082,.354,.071*s).rotation.z=pi/2;
  }
  if (car.year >= 2014 && !ferrari) {
    box(carbon,axle+.26,1.012,0,.204,.028,.048).rotation.z = .16;
  }
  if(early || ferrari) box(carbon,axle+.141,.377,0,.225,.034,1.01).rotation.z = .21;
  if(!early) {
    box(carbon,axle+.226,.939,0,.306,.046,.057,.018).rotation.z=.205;
    pipe(alloy,.008,[axle+.312,.965,0],[axle+.429,.992,0]);
  }
  box(carbon,axle,.156,0,.625,.066,.99).rotation.z = .18;
  for(let i=-3;i<=3;i++) box(carbon,axle+.18,.144,i*.15,.31,.143,.013);
  box(black,axle+.291,.243,0,.176,.112,.116);
  for(let i=0;i<5;i++) box(scarlet,axle+.383,.207+.018*i,0,.008,.012,.089,.002);
  // Wing envelope differences are applied to the entire assembly, including
  // lettering and supports, so they stay registered when the span changes.
  const rearSpan = narrow ? .75 : car.year===2018 ? .95 : early ? .99 : 1.04;
  const rearTop = narrow ? .95 : car.year===2018 ? .8 : modern ? .87 : ferrari ? .91 : .985;
  for(const part of root.children) {
    // Loft UV seams duplicate vertices. Never re-normalise the engine cover
    // as flat triangles while shaping the rear wing above the gearbox.
    if(part.material.transparent || part.name==="bodywork") continue;
    const pos=part.geometry.attributes.position;
    part.updateMatrix();
    const inverse=part.matrix.clone().invert();
    const v=new T.Vector3();
    let changed=false;
    for(let i=0;i<pos.count;i++) {
      v.fromBufferAttribute(pos,i).applyMatrix4(part.matrix);
      if(v.x<axle-.08 || v.y<=.371 || Math.abs(v.z)>.539) continue;
      const blend=T.MathUtils.smoothstep(v.y,.371,.595);
      v.y+=(v.y-.32)*((rearTop-.32)/.704-1)*blend;
      v.z*=1+(rearSpan/1.014-1)*blend;
      v.applyMatrix4(inverse);
      pos.setXYZ(i,v.x,v.y,v.z);
      changed=true;
    }
    if(changed) part.geometry.computeVertexNormals();
  }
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
    add(new T.PlaneGeometry(.86,.61),shadow,x,0,s*(x<0 ? track : rearTrack)).rotation.x = -pi/2;
  }
  for (const part of root.children) if (part.material === shadow) part.name = "fallback-shadow";
  return root;
}
