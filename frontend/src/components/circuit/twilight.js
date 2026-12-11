// View rays are camera-relative. The same horizon stays in place while the
// camera descends from the aerial view to the racing line.
export const twilightSky = `
  varying vec3 vPos;
  uniform vec3 uAccent;
  uniform float uTime;

  float random2(vec2 p) {
    vec3 a = fract(p.xyx * vec3(.1031,.1030,.0973));
    a += dot(a, a.yzx + 33.33);
    return fract((a.x + a.y) * a.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 w = fract(p);
    w = w*w*(3.-2.*w);
    return mix(mix(random2(i),random2(i+vec2(1.,0.)),w.x),
               mix(random2(i+vec2(0.,1.)),random2(i+1.),w.x),w.y);
  }
  void main() {
    vec3 ray = normalize(vPos);
    float h = ray.y;
    vec3 color = vec3(.0024,.0044,.008);
    if (h > -.02) {
      vec2 bearing = normalize(ray.xz+vec2(.00001));
      float dusk = pow(.5+.5*dot(bearing,vec2(-.6,-.8)),4.);
      vec3 horizon = mix(vec3(.052,.068,.118),uAccent*.42+vec3(.105,.055,.038),.26+.74*dusk);
      float mist = exp(-max(h,0.)*7.5);
      color = mix(vec3(.004,.007,.023),horizon,mist);
      vec2 p = ray.xz/(.10+max(h,0.)) + vec2(uTime*.013,0.);
      float clouds = .55*noise(p*1.4)+.3*noise(p*3.2)+.15*noise(p*7.);
      color *= 1.-.63*smoothstep(.36,.76,clouds)*smoothstep(.035,.2,h);
      vec2 stars = ray.xz/(.32+h)*320.;
      float star = step(.996,random2(floor(stars))) * (1.-smoothstep(.0,.37,length(fract(stars)-.5)));
      color += star*smoothstep(.08,.3,h)*.34;
      // Low wooded ridges break up the horizon behind the festival lights.
      float ridge = .013+.029*noise(bearing*7.)+.006*noise(bearing*182.);
      float skyline = smoothstep(ridge-.002,ridge+.002,h);
      vec3 hills = vec3(.006,.011,.017)+uAccent*.008;
      float lamps = smoothstep(.78,.98,noise(bearing*330.)) * exp(-abs(h-.012)*540.);
      color = mix(hills+vec3(.9,.45,.17)*lamps,color,skyline);
    }
    gl_FragColor = vec4(color,1.);
    #include <colorspace_fragment>
  }`;
