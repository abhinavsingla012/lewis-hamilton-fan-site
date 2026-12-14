import * as T from "three";
import { models } from "./models.js";
import { siHp, siShell, siFerrari, siVodafone, siSap, siPuma, siEpson, siBlackberry, siMclaren } from "simple-icons";

const white = "#fff", dark = "#070912", aqua = "#00cbbb", red = "#ff2105";

// Draw in a 1000 x 500 design space. The second side has reversed panel
// coordinates but the type and brand marks must still read left to right.
function artwork(ctx, reverse) {
  function at(x,y,draw) {
    ctx.save();
    ctx.translate(x,y);
    if (reverse) ctx.scale(-1,1);
    draw();
    ctx.restore();
  }
  function text(label,x,y,w,h,color=white,font="bold Arial") {
    at(x,y,() => {
      ctx.font = font.replace(" ", " 100px ");
      ctx.textBaseline = "middle";
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.scale(w/ctx.measureText(label).width,h/72);
      ctx.fillText(label,0,3);
    });
  }
  function icon(mark,x,y,w,h,color) {
    at(x,y,() => {
      ctx.fillStyle = color;
      ctx.scale(w/24,h/24);
      ctx.translate(-12,-12);
      ctx.fill(new Path2D(mark.path));
    });
  }
  function path(d,color,stroke=0) {
    const shape = new Path2D(d);
    if (stroke) {
      ctx.strokeStyle = color;
      ctx.lineWidth = stroke;
      ctx.stroke(shape);
    } else {
      ctx.fillStyle = color;
      ctx.fill(shape);
    }
  }
  function oval(x,y,w,h,color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x,y,w/2,h/2,0,0,Math.PI*2);
    ctx.fill();
  }
  function star(x,y,w,h,color,ring=true) {
    at(x,y,() => {
      ctx.scale(w/100,h/100);
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0,0,47,0,2*Math.PI);
      if (ring) ctx.stroke();
      for(let i=0;i<3;i++) {
        path("M-6 2 L0 -47 L6 2 L0 6Z",color);
        ctx.rotate(Math.PI*2/3);
      }
    });
  }
  function drop(x,y,w,h) {
    at(x,y,() => {
      ctx.scale(w/100,h/100);
      path("M-42 -46H44L25 -8A34 34 0 1 1 -26 -6L-9 -29H-42Z",white);
      path("M-40 -43H39L20 -6A30 30 0 1 1 -22 -5L-3 -32H-40Z",aqua);
      oval(0,16,36,36,white);
      oval(0,16,30,30,dark);
    });
  }
  return {text,icon,path,oval,star,drop};
}

function paintPanel(ctx,car,part,reverse) {
  const {year} = car;
  const mclaren = year < 2010, ferrari = year === 2025, black = year === 2020;
  const {text,icon,path,oval,star,drop} = artwork(ctx,reverse);
  const silver = mclaren ? "#bbc2c8" : year === 2014 ? "#adb9bb" : "#939da6";
  const base = mclaren ? silver : ferrari ? "#c3001a" : black ? "#101219" : silver;
  const number = String(models[car.id].number);
  const ink = black || ferrari ? white : dark;
  const fill = color => { ctx.fillStyle = color; ctx.fillRect(0,0,1000,500); };
  fill(base);

  if (part === "sill") {
    fill("#14171d");
    text("ambipar",141,117,101,52);
    text("VGW",127,292,92,83);
    text("PLAY",201,292,54,64,"#dbbe64");
    for(const [i,label] of ["VISTAJET","SKF","NGK","MAHLE","brembo"].entries())
      text(label,474+i*91,223,76,94);
    oval(928,247,61,193,"#848991");
    text("FIA",928,247,47,92,dark);
  }
  if (part === "pod") {
    if (year === 2018 || year === 2014) fill("#42505a");
    if (mclaren) {
      const panel = "M57 75Q95 42 244 103C540 235 824 194 1050 145L1040 370C665 287 374 479 167 393Q16 354 57 75Z";
      path(panel,dark,26);
      path(panel,red);
      icon(siVodafone,186,233,142,238,white);
      text("vodafone",463,268,386,92);
    } else if (ferrari) {
      path("M0 350 Q400 460 1000 289 V500H0Z",dark);
      oval(169,216,137,203,"#ffda00");
      icon(siShell,169,214,157,267,"#f32c16");
      text("CEVA",368,192,173,55);
      text("LOGISTICS",368,237,153,21);
      text("PERONI",365,301,143,36);
      text("Ray-Ban",602,221,282,119,white,"italic Georgia");
      icon(siPuma,56,118,68,107,white);
    } else {
      const stripe = year === 2014 ? "M0 269 Q361 397 1020 224"
        : "M-12 304 C300 442 531 410 1010 250";
      path(stripe+" L1020 550H-10Z",dark);
      path(stripe,aqua,year === 2014 ? 92 : black ? 14 : 26);
      if (year === 2018) path("M0 336 Q350 504 1000 253","#008e93",10);
      drop(116,214,128,209);
      if (black) {
        text("PETRONAS",338,138,249,42);
        text("SYNTIUM",382,224,401,107,white,"italic Arial");
      } else text("PETRONAS",394,216,456,87,year === 2019 ? dark : white);
      text("PETRONAS",792,222,135,20,ink);
      text("PRIMAX",789,251,145,28,ink);
    }
  }

  if (part === "cover") {
    if (mclaren) {
      path("M-10 0H1020V65Q405 11 -10 38Z",red);
      if (year === 2008) path("M0 333Q205 235 578 449L772 500H0Z","#414950");
      path("M0 355 Q260 254 570 491H302Z",red);
      text("Santander",193,68,185,26,dark);
      text("Mobil",242,137,216,59,dark);
      text("1",384,137,42,59,dark);
      star(125,218,45,56,dark);
      text("Mercedes-Benz",289,221,263,30,dark,"normal Georgia");
      text("BOSS",88,324,90,22,dark);
    } else if (ferrari) {
      path("M122 0H538L665 338H489L394 249H232Z",white);
      path("M325 231L544 176L585 293L366 322Z","#24262c");
      for(let i=0;i<12;i++) {
        const x=333+i*18;
        path(`M${x} ${234-4.4*i}l33 ${82+2*i}`,"#46484c",4);
      }
      oval(363,146,143,182,white);
      icon(siHp,363,146,138,181,"#0081cf");
      text("ZCG",82,108,98,32);
      text("IBM",135,238,114,45);
      text("44",747,135,121,85);
      text("UniCredit",754,233,213,59);
    } else {
      if (year >= 2019) {
        const fade = ctx.createLinearGradient(98,125,750,250);
        fade.addColorStop(0,base);
        fade.addColorStop(1,black ? "#080a0f" : "#20252d");
        fill(fade);
        for (let j=0;j<16;j++) for(let i=0;i<27;i++) {
          const x=i*34+(j%2)*17+155;
          ctx.globalAlpha = Math.min(.72,(x-155)/600)*(black ? .46 : 1);
          star(x,j*35,19,25,white,false);
        }
        ctx.globalAlpha=1;
        text("44",747,179,148,128);
        if (black) {
          path("M0 0H319L241 143H0Z","#8e132d");
          text("INEOS",151,87,182,59);
        } else text("Qualcomm",154,98,182,32,dark);
      } else {
        path("M0 500V256Q246 -9 671 158L1000 380V500Z",year === 2014 ? "#36454f" : "#121e26");
        if (year === 2018) path("M20 337Q321 204 980 428L994 490L31 431Z","#1e303c");
        star(339,187,173,230,white);
        text("///AMG",553,236,203,45);
        text("PETRONAS",555,274,161,16,aqua);
        if (year === 2014) icon(siBlackberry,121,129,125,156,dark);
        else text("Qualcomm",122,108,170,30,dark);
      }
    }
  }

  if (part === "flank") {
    if (mclaren) {
      path("M0 0H1000V66Q700 96 0 326Z",red);
      text("aigo",825,135,122,50,dark);
      text("JOHNNIE WALKER",827,224,160,26,dark,"normal Georgia");
    } else if (ferrari) {
      path("M0 362L1000 150V500H0Z",dark);
      text("UniCredit",149,300,148,42);
      text("RICHARD MILLE",767,129,202,30);
      text("VGW PLAY",780,259,123,23);
      path("M890 116H936V184L913 202L890 184Z","#ffce00");
      icon(siFerrari,913,155,32,67,dark);
    } else {
      const line = "M-10 371 Q545 30 1010 218";
      path(line+" V500H-10Z",dark);
      path(line,aqua,20);
      if (year === 2018) path("M0 398 Q560 62 1000 252","#005c62",11);
      text("///AMG",827,120,163,40,ink);
    }
  }
  if (part === "nose") {
    if (mclaren) {
      path("M228 0L374 500H405L245 0ZM772 0L626 500H595L755 0Z",red);
      icon(siVodafone,500,116,253,79,red);
      text(number,500,212,number.length===1 ? 125 : 206,59,red);
      icon(siSap,500,324,172,54,dark);
      star(500,419,127,41,dark);
      icon(siMclaren,500,470,116,38,red);
    } else if (ferrari) {
      text(number,500,73,318,74);
      icon(siShell,500,197,222,70,"#ffcf00");
      path("M414 259H586V300L500 319L414 300Z","#ffdf08");
      icon(siFerrari,500,284,133,44,dark);
      text("UniCredit",500,383,268,22);
      text("aws",500,444,151,18);
    } else {
      path("M186 0L354 500H375L213 0ZM814 0L646 500H625L787 0Z",aqua);
      text("44",500,85,325,73,black ? white : "#df1024");
      text("PETRONAS",500,185,420,26,ink);
      drop(500,267,206,62);
      text("PIRELLI",500,344,231,19,ink);
      star(500,434,181,57,ink);
    }
  }

  if (part === "endplate") {
    if (mclaren) {
      oval(496,137,638,195,dark);
      oval(496,137,604,178,silver);
      text("Henkel",496,137,477,79,dark);
      text("SCHÜCO",500,310,709,66,dark);
      text("Hilton",480,407,393,49,dark,"normal Georgia");
    } else if (ferrari) {
      fill(dark);
      text("V-Power",reverse ? 421 : 570,168,652,87);
      icon(siShell,111,170,133,174,"#ffcf00");
      text("VGW PLAY",523,315,754,60,"#ebc767");
    } else {
      fill("#14171d");
      if (year === 2014) text("BlackBerry",500,228,846,99);
      else {
        icon(siEpson,500,147,716,628,white);
        text("CROWDSTRIKE",500,268,830,47);
        if (black) { path("M0 371H1000V500H0Z","#930e21"); text("INEOS",500,434,483,72); }
      }
    }
  }
  if (part === "rear") {
    fill(mclaren ? red : ferrari ? white : "#067d80");
    if (ferrari) for (const x of [205,500,795]) icon(siHp,x,250,209,414,"#0081cf");
    else text(mclaren ? "vodafone" : "PETRONAS",500,253,924,302);
  }
  if (part === "flap") {
    fill(mclaren ? red : dark);
    if (ferrari) path("M0 0H390L312 500H0ZM1000 0H610L688 500H1000Z",base);
    if (!mclaren && !ferrari) {
      fill(black ? "#181a20" : "#868f9a");
      path("M94 0H115L100 500H78ZM906 0H885L900 500H922Z",aqua);
      path("M0 0H91L74 500H0ZM1000 0H909L926 500H1000Z",dark);
    }
    for (const x of [225,775]) {
      if (mclaren) {
        icon(siVodafone,x-123,250,47,265,white);
        text("vodafone",x+31,250,231,202);
      } else if (ferrari) {
        text("UniCredit",x,250,212,198);
      } else {
        text("PETRONAS",x,154,176,112,ink);
        text("SYNTIUM",x,317,189,135,ink,"italic Arial");
      }
    }
  }
  if (part === "front") {
    fill(mclaren ? silver : dark);
    if (mclaren) {
      oval(494,236,646,155,dark);
      oval(494,236,621,133,silver);
      text("Henkel",494,236,486,94,dark);
    }
    else if (ferrari) text("aws",500,246,526,158);
    else {
      text("IWC",500,221,485,150,white,"bold Georgia");
      text("S C H A F F H A U S E N",500,351,586,43);
    }
  }
  // Shut lines and flush quarter-turn fasteners follow the panel atlas.
  // The thin highlight sits on the illuminated side of the gap.
  function joint(d, bolts) {
    ctx.save();
    ctx.translate(1.3,1.4);
    path(d,"rgba(255,255,255,.29)",1.7);
    ctx.restore();
    path(d,"rgba(6,9,13,.6)",1.65);
    for(const [x,y] of bolts) {
      oval(x,y,5,6,"#121419");
      oval(x,y,3.4,4.2,"#a8adb1");
      path(`M${x-1.3} ${y+1}l2.6 -2`,"#16191c",1);
    }
  }
  if (part==="cover") {
    joint("M42 0Q37 118 43 166L76 271L76 485",[[50,78],[56,178],[83,281]]);
    joint("M540 0Q554 62 572 128L621 308",[[553,37],[582,134],[607,228]]);
  }
  if (part==="pod") {
    joint("M30 0Q18 198 45 313L78 500",[[34,97],[35,251],[62,366]]);
    joint("M0 402Q352 471 1000 352",[[122,418],[357,423],[623,405]]);
  }
  if (part==="nose") joint("M0 160H1000",[[411,165],[589,165]]);
  if (part==="front" || part==="endplate")
    joint("M78 378L911 378",[[149,367],[825,367]]);

}

// Normalised UVs address the near and far halves of the same texture atlas.
export function livery(car,part,metalness=.32) {
  const canvas = document.createElement("canvas");
  const both = ["cover","pod","endplate","front","sill"].includes(part);
  const size = ["cover","pod","nose","flap"].includes(part) ? 1024 : 512;
  canvas.width = part === "nose" ? 2*size : size;
  canvas.height = both || part === "nose" ? size : size/2;
  const ctx = canvas.getContext("2d");
  ctx.scale(size/1000,size/1000);
  function panel(name,x,y,reverse=false,stretch=1) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(1,stretch);
    ctx.beginPath();
    ctx.rect(0,0,1000,500);
    ctx.clip();
    paintPanel(ctx,car,name,reverse);
    ctx.restore();
  }
  if (part === "nose") {
    panel(part,0,0,false,2);
    panel("flank",1000,0);
    panel("flank",1000,500,true);
  } else {
    panel(part,0,0);
    if (both) panel(part,0,500,true);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const painted = ["cover","pod","nose","sill"].includes(part);
  const chrome = car.year < 2010;
  const satin = car.year === 2025 || car.year === 2020;
  const material = new T.MeshPhysicalMaterial({
    map, vertexColors: painted, metalness: satin ? .065 : chrome ? (painted ? .81 : .52) : metalness,
    roughness: satin ? .52 : chrome ? .241 : .34,
    clearcoat: painted ? (satin ? .065 : .23) : .035,
    clearcoatRoughness: satin ? .4 : .2,
  });
  // The same atlas carries the metallic substrate and the opaque vinyl.
  // Sample the original linear albedo before the vertex cavity tint. This
  // keeps white lettering, black ink and saturated graphics non-metallic.
  material.dithering = true;
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_fragment>", `#include <map_fragment>
        float hi = max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b);
        float lo = min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b);
        float silver = smoothstep(.07,.24,lo)*(1.-smoothstep(.63,.85,hi))*
          (1.-smoothstep(.12,.245,hi-lo));`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
        metalnessFactor *= silver;
        roughnessFactor = mix(max(.415,roughnessFactor),roughnessFactor,silver);`);
  };
  return material;
}
