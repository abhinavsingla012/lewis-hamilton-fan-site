import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { models } from "./models";

const pi = Math.PI;
const sides = [-1, 1];

// Loft rounded cross sections along the wheelbase. Each row is x, centre height,
// half-height, half-width and lateral offset from the centreline.
function shell(rows) {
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
  return geometry;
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
  const { base, trim, number, axle, track, wing, nose, fin, blades } = models[car.id];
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
    root.add(mesh);
    return mesh;
  };
  const box = (mat,x,y,z,l,h,w,r=.008) =>
    add(new RoundedBoxGeometry(l,h,w,1,r), mat,x,y,z);
  const pipe = (mat, r, ...points) => {
    const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    return add(new T.TubeGeometry(path, points.length === 2 ? 1 : 28, r, 8), mat);
  };
  const badge = graphic(ctx => {
    ctx.font = "italic 1000 325px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 24;
    ctx.strokeStyle = "#111319";
    ctx.fillStyle = early || (car.year >= 2018 && car.year < 2020) ? "#ff382d" : "white";
    ctx.strokeText(number,0,115);
    ctx.fillText(number,0,115);
  });

  // Floor, monocoque, tapered nose and airbox.
  const tip = -axle - .76;
  const floor = paint("#101116",.14,.69);
  add(shell([[-axle+.52,.085,.025,.24],[-.59,.085,.025,track*.85],
    [-.27,.085,.025,track*.93],[axle-.27,.085,.025,track*.93],
    [axle+.16,.085,.025,.49]]),floor);
  add(shell([
    [tip,nose,.042,.073],[tip+.1,nose+.02,.067,.105],
    [-axle,.385,.085,.145],[-1.12,.455,.118,.205],[-.78,.46,.16,.27],
    [-.5,.365,.23,.305],[.18,.36,.24,.31],[.96,.27,.175,.24],[axle+.1,.22,.12,.14],
  ]),body);
  add(shell([
    [.065,.655,.21,.145],[.155,.71,.265,.18],[.32,.665,.25,.202],
    [.66,.54,.225,.19],[1.12,.415,.18,.145],[axle,.355,.09,.085],
  ]),body);
  box(black,.05,.806,0,.054,.162,.224,.027);
  box(carbon,.21,.989,0,.052,.075,.05);
  box(early ? accent : gold,.205,1.041,0,.08,.051,.31,.024);
  add(shell([[.24,.81,.12,.012],[.5,.744,.142,.012],
    [.5+fin,.59,.115,.01],[.62+fin,.54,.065,.01]]), ferrari ? accent : body);
  add(new T.PlaneGeometry(.38,.38),badge,-1.15,.585,0).rotation.set(-pi/2,0,-pi/2);
  box(body,-.232,.524,0,.664,.157,.545,.074);
  box(black,-.25,.576,0,.56,.09,.416,.045);
  const helmet = add(new T.SphereGeometry(.155,32,20),paint(car.year === 2020 ? "#7137be" : "#ffce05"),-.14,.672,0);
  helmet.scale.y = 1.1;
  const visor = add(new T.SphereGeometry(.16,32,16,0,2*pi,1.16,.56),carbon,-.15,.675,0);
  visor.scale.x = 1.04;
  if (car.year >= 2018) {
    const halo = ferrari ? body : carbon;
    pipe(halo,.025,[.08,.615,-.24],[-.32,.765,-.25],[-.56,.79,0],[-.32,.765,.25],[.08,.615,.24]);
    pipe(halo,.021,[-.56,.79,0],[-.6,.48,0]);
  }

  const lettering = graphic(ctx => {
    ctx.textAlign = "center";
    ctx.font = "italic bold 72px Arial";
    ctx.fillStyle = early || ferrari || car.id === "w11" ? "white" : "#10282e";
    ctx.fillText(car.team.toUpperCase(),0,23,480);
  });
  // Wheel faces are shared by all four tyres.
  const sidewall = graphic(ctx => {
    ctx.strokeStyle = early ? "#ececec" : ferrari ? "#ff3937" : "#ffe345";
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 6;
    if (!early) {
      ctx.beginPath();
      ctx.arc(0,0,231,0,2*pi);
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
    if (ferrari || car.year === 2008) disc(rim*.98,.012,carbon,.01);
    add(new T.TorusGeometry(rim,.008,8,48),early ? alloy : carbon,x,radius,face);
    add(new T.PlaneGeometry(radius*2,radius*2),sidewall,x,radius,face+s*.002).rotation.y = s > 0 ? 0 : pi;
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
      [-.06,.355,.231,.237,pod*s],[.27,.33,.216,.213,(pod-.014)*s],
      [.75,.265,.142,.15,.39*s],[axle-.32,.18,.064,.07,.265*s],
    ]),early ? accent : body);
    const decal = add(new T.PlaneGeometry(.46,.46),lettering,.05,.347,(pod+.241)*s);
    decal.rotation.y = (s > 0 ? 0 : pi) + s*.075;
    box(black,-.396,.432,pod*s,.04,.135,.323,.02);
    pipe(early ? body : accent,early ? .034 : .018,
      [-.385,.505,(pod+.146)*s],[-.19,.49,(pod+.23)*s],[.21,.413,(pod+.213)*s],
      [.64,.31,.586*s],[1.14,.21,.418*s]);
    pipe(accent,.012,[tip+.04,nose+.034,.079*s],[-axle,.43,.131*s],[-.84,.559,.224*s],[-.53,.561,.244*s]);
    pipe(carbon,.014,[-.54,.505,.246*s],[-.49,.622,.52*s]);
    box(body,-.49,.632,.549*s,.093,.067,.164,.03);
    box(early ? accent : carbon,.19,.134,track*.917*s,1.97,.072,.026);
    box(carbon,tip+.119,nose*.56,.072*s,.12,nose-.05,.025);
    box(early ? accent : carbon,tip+.144,.168,wing*s,.52,.198,.028).rotation.z = .09;
    for (const edge of [.64,.78]) {
      box(carbon,tip+.159,.159,wing*edge*s,.29,.139,.012).rotation.z = .21;
    }
    box(body,tip+.068,.106,wing*s,.47,.03,.074);
    box(carbon,axle+.16,.553,.098*s,.087,.578,.034).rotation.z = -.16;
    box(early ? body : carbon,axle+.225,.79,.51*s,.56,.44,.026,.012);
    box(accent,axle+.218,.99,.526*s,.54,.044,.012);
    add(new T.PlaneGeometry(.39,.39),badge,axle+.225,.784,.529*s).rotation.y = s > 0 ? 0 : pi;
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
    const material = i === 0 ? carbon : i === blades-1 || early ? accent : body;
    add(shell(rows),material).rotation.y = -pi/2;
  }
  box(early ? accent : body,axle+.194,.84,0,.39,.065,1.01).rotation.z = .24;
  box(early ? accent : carbon,axle+.393,.956,0,.203,.041,1.01).rotation.z = .52;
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
