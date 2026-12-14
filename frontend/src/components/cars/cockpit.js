import * as T from "three";

// The top of the tub dips into a seat well. Keep the rim and the lower
// surface intact, including where the cross-section narrows at the scuttle.
export function seatWell(x,y,z) {
  const d = ((x+.26)/.31)**4 + (z/.218)**4;
  return T.MathUtils.smoothstep(y,.37,.49)*(1-T.MathUtils.smoothstep(d,.45,1.26));
}

export function cockpit(year,{decal,box,pipe,add,paint,body,carbon,black,alloy,scarlet,turquoise}) {
  const old = year < 2010;
  const foam = paint("#18171b",.02,.94);
  const belt = paint(old ? "#b02123" : "#282931",.06,.79);
  const rimHeight = year === 2007 ? .555 : .589;
  box(foam,-.26,.373,0,.44,.045,.33,.02);
  box(foam,-.099,.48,0,.069,.249,.311,.032).rotation.z = -.4;
  box(foam,-.046,.626,0,.106,.14,.302,.044).rotation.z = -.21;
  for(const s of [-1,1]) {
    pipe(body,.028,[-.59,.547,.147*s],[-.39,rimHeight,.21*s],[-.08,rimHeight+.014,.207*s],[.105,.665,.147*s]);
    box(foam,-.15,rimHeight-.012,.18*s,.284,.097,.067,.031);
    box(belt,-.149,.489,.08*s,.013,.226,.043,.005).rotation.z = -.39;
    box(alloy,-.153,.512,.08*s,.013,.028,.048,.003).rotation.z = -.39;
    pipe(belt,.016,[-.187,.397,.08*s],[-.235,.407,.061*s],[-.27,.411,.022*s]);
    pipe(foam,.018,[-.412,.569,s*.104],[-.431,.617,s*.119],[-.456,.663,s*.107],[-.456,.659,s*.073]);
    box(alloy,-.463,.609,.074*s,.007,.071,.039,.003).rotation.z=.45;
  }
  add(new T.CylinderGeometry(.028,.028,.015,16),scarlet,-.27,.424,0);
  pipe(carbon,.024,[-.565,.491,0],[-.44,.605,0]);
  box(carbon,-.436,.613,0,.031,.121,.198,.014).rotation.z = .45;
  box(black,-.427,.642,0,.008,old ? .024 : .052,.104,.004).rotation.z = .45;
  // The wheel faces the driver. Both displays show a parked car in neutral.
  const display = decal(ctx => {
    ctx.fillStyle = "#101417";
    ctx.fillRect(-256,-256,512,512);
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    if(old) {
      ctx.fillStyle="#eb5943";
      ctx.font="bold 212px monospace";
      ctx.fillText("0  N  0",0,0,480);
    } else {
      ctx.fillStyle="#edf4fc";
      ctx.font="bold 230px monospace";
      ctx.fillText("N",0,0);
      ctx.font="bold 53px monospace";
      ctx.fillText("0",159,0);
      ctx.fillText("0",-159,0);
      ctx.fillStyle="#7acacf";
      ctx.font="bold 42px monospace";
      ctx.fillText("RPM",-159,-87);
      ctx.fillText("KM/H",159,-87);
      for(let i=0;i<20;i++) ctx.fillRect(-210+i*21,169,16,24);
    }
  });
  const screen = add(new T.PlaneGeometry(.098,old ? .022 : .048),display,-.422,.6445,0);
  screen.rotation.z=.45;
  screen.rotateY(Math.PI/2);
  const hues = [turquoise,paint("#fcbe00"),scarlet,alloy];
  for(const s of [-1,1]) {
    pipe(belt,.014,[-.084,.567,s*.079],[-.147,.512,s*.081],[-.184,.423,s*.078],[-.268,.412,s*.019]);
    box(alloy,-.165,.483,s*.081,.016,.033,.047,.003).rotation.z=-.4;
  }
  function control(x,y,z,r,mat) {
    const button = add(new T.CylinderGeometry(r,r,.009,12),mat,x,y,z);
    button.rotation.z = Math.PI/2+.45;
  }
  for(let i=0;i<13;i++) control(-.437,.674,(i-6)*.007,.0027,hues[Math.floor(i/5)]);
  for(let i=-1;i<=1;i++) {
    control(-.398,.588,.047*i,.016,hues[i+1]);
    control(-.391,.592,.047*i,.011,black);
  }
  for(const s of [-1,1]) for(let i=0;i<4;i++)
    control(-.41-.008*i,.608+i*.017,s*.078,.006,hues[i]);
  for(const x of [-.93,-.865]) pipe(black,.003,[x,.554,0],[x+.02,.684,0]);
  if (year >= 2018) {
    const halo = year === 2025 ? body : carbon;
    pipe(halo,.026,[.08,.613,-.223],[-.207,.742,-.254],[-.468,.765,-.167],
      [-.564,.762,0],[-.468,.765,.167],[-.207,.742,.254],[.08,.613,.223]);
    pipe(halo,.022,[-.564,.762,0],[-.603,.529,0]).scale.z=.7;
    for(const s of [-1,1]) pipe(carbon,.006,[.013,.684,.239*s],[-.253,.773,.252*s],[-.46,.795,.164*s]);
  }
}
