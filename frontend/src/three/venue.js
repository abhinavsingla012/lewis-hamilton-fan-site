import * as THREE from "three";

// World-space plan in X/Z. Keep the surrounding park independent of the lap
// coordinates so new scenery never alters the car trajectory or gate positions.
export const PARK_SIZE = 2048;
export const WHEEL = { x: -408, z: -145, radius: 51 };
export const WING = { x: -198, z: 30, angle: .222 };

const access = [
  [[-1024, 305], [-614, 267], [-490, 169], [-458, 30], [-482, -147], [-367, -227], [-150, -247], [-41, -381], [134, -522], [320, -471], [547, -290], [547, -207], [455, 41], [300, 232], [193, 311], [-205, 463], [-416, 434], [-490, 169]],
  [[-1024, -520], [-608, -361], [-367, -227], [-296, -166], [-206, -192], [-150, -247]],
  [[-310, 1024], [-216, 517], [-205, 463], [-104, 411], [235, 1024]],
  [[300, 232], [454, 151], [1024, 257]],
  [[-458, 30], [-267, 96], [-74, 55], [13, 127], [100, 124], [300, 232]],
  [[-41, -381], [-80, -215], [34, -180], [87, -141], [126, -136]],
  [[134, -522], [122, -613], [466, -1024]],
  [[547, -290], [1024, -467]],
];

function randomSource() {
  let seed = 44;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Paint the distant fields, service roads, floodlight pools and ambient shadows
// into one anisotropic texture. No shadow-map passes or per-frame canvas drawing.
export function buildPark(curve, stands, lamps, compact) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = compact ? 1536 : 3072;
  const ctx = canvas.getContext("2d");
  const random = randomSource();
  const trees = [];
  const lights = [];
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(canvas.width / PARK_SIZE, canvas.height / PARK_SIZE);

  ctx.fillStyle = "#10181c";
  ctx.fillRect(-1024,-1024,2048,2048);
  ctx.save();
  ctx.rotate(-.34);
  for (let y = -1450; y < 1450; y += 105) {
    for (let x = -1450; x < 1450; x += 182) {
      ctx.fillStyle = ["#142026","#182527","#162227","#101d21"][Math.floor(random()*4)];
      ctx.fillRect(x,y,180,104);
      ctx.fillStyle = "#00000013";
      for (let j = 0; j < 180; j += 12) ctx.fillRect(x+j,y,6,104);
    }
  }
  ctx.restore();

  const pool = (x, z, radius, color) => {
    const grad = ctx.createRadialGradient(x,z,0,x,z,radius);
    grad.addColorStop(0,color);
    grad.addColorStop(1,"transparent");
    ctx.fillStyle = grad;
    ctx.fillRect(x-radius,z-radius,radius*2,radius*2);
  };
  const stroke = (width, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  ctx.lineJoin = "round";
  for (const road of access) {
    ctx.beginPath();
    ctx.moveTo(...road[0]);
    for (let i = 1; i < road.length; i++) {
      const [x,z] = road[i-1];
      const dx = road[i][0]-x, dz = road[i][1]-z;
      const length = Math.hypot(dx,dz);
      ctx.lineTo(...road[i]);
      for (let d = 0; d < length; d += 29) {
        const px = x+(d*dx-6*dz)/length, pz = z+(d*dz+6*dx)/length;
        if (Math.hypot(px,pz) > 450) lights.push([px,pz]);
        pool(px,pz,18,"#ffad603e");
      }
    }
    stroke(15,"#080f14");
    stroke(10,"#2b323a");
    ctx.setLineDash([5,6]);
    stroke(.85,"#838786");
    ctx.setLineDash([]);
  }

  // Woodland belts around the perimeter, with low canopies on the infield.
  const samples = curve.getSpacedPoints(400);
  function grove(cx,cz,spread,count) {
    for (let i = 0; i < count; i++) {
      const a = random()*Math.PI*2, d = Math.sqrt(random())*spread;
      const x = cx + d*Math.cos(a), z = cz + d*Math.sin(a)*.57;
      const r = 3+random()*6;
      if (Math.hypot(x,z) < 560 && samples.some(p => (p.x-x)**2+(p.z-z)**2 < 53**2)) continue;
      if (stands.some(({position:p}) => Math.hypot(p[0]-x,p[2]-z)<80)) continue;
      if (Math.abs(x-WHEEL.x)<68 && Math.abs(z-WHEEL.z)<40) continue;
      trees.push([x,z,r,random()]);
      pool(x-r*.45,z+r*.5,r*2.1,"#000309ee");
    }
  }
  for (let i = 0; i < 52; i++) {
    const a = i*2.4, d = 603+random()*275;
    grove(Math.cos(a)*d,Math.sin(a)*d,90,compact?20:45);
  }
  for (const [x,z,r] of [[-427,223,49],[-269,-217,64],[27,-198,64],[277,-176,42],[406,74,73],[164,350,66],[-417,-50,46],[-285,395,52],[11,-423,48]]) {
    grove(x,z,r,compact?30:65);
  }
  for (const [x,z] of lights) pool(x,z,10,"#ffbd6c41");

  // Contact falloff under the actual circuit, including its elevation changes.
  ctx.beginPath();
  for (const p of curve.getSpacedPoints(780)) ctx.lineTo(p.x,p.z);
  ctx.closePath();
  stroke(94,"#00051029");
  stroke(80,"#00040a64");
  stroke(70,"#00040ad4");
  for (const {position:[x,,z],rotation:[,angle]} of stands) {
    ctx.save();
    ctx.translate(x,z);
    ctx.rotate(-angle);
    ctx.fillStyle = "#090e16";
    ctx.fillRect(-64,-22,128,45);
    for (let i=-50;i<=50;i+=25) pool(i,21,24,"#b1ceff4d");
    ctx.restore();
  }
  for (const {position:[x,,z]} of lamps) pool(x,z,53,"#adc9ff6a");
  pool(WHEEL.x,WHEEL.z,92,"#799cc269");
  ctx.save();
  ctx.translate(WING.x,WING.z);
  ctx.rotate(-WING.angle);
  ctx.fillStyle = "#272e34";
  ctx.fillRect(-96,-31,192,64);
  ctx.fillStyle = "#070c11";
  ctx.fillRect(-91,-19,180,40);
  for (let x=-82;x<84;x+=11) {
    pool(x,-21,20,"#ffe0a75a");
    ctx.strokeStyle = "#899197";
    ctx.lineWidth = .55;
    ctx.strokeRect(x,22,9,10);
  }
  ctx.restore();

  // Paint follows the long straight so it reads from the opening camera angle.
  ctx.save();
  ctx.translate(-133,157);
  ctx.rotate(-.355);
  ctx.textAlign = "center";
  // Draw the numerals as paths so a late or missing display font cannot change the paint.
  ctx.fillStyle = "#5c7076";
  for (const offset of [-63, -2]) {
    ctx.save();
    ctx.translate(offset, -38);
    ctx.transform(1,0,-.18,1,0,0);
    ctx.beginPath();
    ctx.moveTo(0,36);
    ctx.lineTo(30,0);
    ctx.lineTo(52,0);
    ctx.lineTo(52,35);
    ctx.lineTo(59,35);
    ctx.lineTo(59,48);
    ctx.lineTo(52,48);
    ctx.lineTo(52,60);
    ctx.lineTo(36,60);
    ctx.lineTo(36,48);
    ctx.lineTo(0,48);
    ctx.closePath();
    ctx.moveTo(18,35);
    ctx.lineTo(36,35);
    ctx.lineTo(36,13);
    ctx.closePath();
    ctx.fill("evenodd");
    ctx.restore();
  }
  ctx.font = "bold 16px Arial, sans-serif";
  ctx.fillStyle = "#82929a";
  ctx.fillText("S I L V E R S T O N E",0,47);
  ctx.restore();
  const fade = ctx.createRadialGradient(0,0,550,0,0,1020);
  fade.addColorStop(0,"transparent");
  fade.addColorStop(1,"#080e17");
  ctx.fillStyle = fade;
  ctx.fillRect(-1024,-1024,2048,2048);
  // Distant village lights spill into the darker fields beyond the venue.
  for (let i = 0; i < 35; i++) {
    const angle = random()*Math.PI*2;
    const distance = 710+random()*256;
    ctx.save();
    ctx.translate(Math.sin(angle)*distance,Math.cos(angle)*distance);
    ctx.rotate(random()*Math.PI);
    pool(0,0,135,"#ec8b4714");
    for (let row=0;row<5;row++) {
      for (let lot=0;lot<21;lot++) {
        if (random()<.48) continue;
        const x = lot*8-80, z = row*13-26+random()*5;
        pool(x,z,8,"#ffb35a4d");
        ctx.fillStyle = random()<.25 ? "#b5c1d3" : "#ffb662";
        ctx.fillRect(x,z,2+random()*2,1.6);
      }
    }
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, trees, lights };
}
