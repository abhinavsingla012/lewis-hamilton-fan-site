import * as THREE from "three";

/** Public-domain elevation and a matching 50m land mask, not fictional terrain noise. */
export const createAtlasSurface = image => {
  const terrainTexture = new THREE.Texture(image);
  terrainTexture.colorSpace = THREE.NoColorSpace;
  terrainTexture.wrapS = THREE.RepeatWrapping;
  terrainTexture.minFilter = THREE.LinearMipmapLinearFilter;
  terrainTexture.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      phase: { value: 0 },
      terrain: { value: terrainTexture },
      texel: { value: new THREE.Vector2(1 / image.width, 1 / image.height) },
      ocean: { value: new THREE.Color("#060c14") },
      lowland: { value: new THREE.Color("#1b2d38") },
      highland: { value: new THREE.Color("#3c5057") },
      contourInk: { value: new THREE.Color("#4a7780") },
    },
    vertexShader: `
      varying vec3 spherePosition;
      uniform sampler2D terrain;
      varying vec3 surfaceNormal;
      varying vec3 viewDirection;
      varying vec3 eastDirection;
      varying vec3 northDirection;
      void main() {
        vec3 p = normalize(position);
        float longitude = atan(p.x, p.z);
        spherePosition = p;
        vec2 uvGeo = vec2(longitude/6.28318530718+.5, asin(clamp(p.y,-1.,1.))/3.14159265359+.5);
        // Keep the peaks under the border and graticule layers.
        float height = texture2D(terrain,uvGeo).r;
        vec4 eye = modelViewMatrix * vec4(position + p * height * .0018, 1.);
        surfaceNormal = normalize(normalMatrix * normal);
        viewDirection = normalize(-eye.xyz);
        vec3 east = vec3(cos(longitude),0.,-sin(longitude));
        eastDirection = normalize(normalMatrix * east);
        northDirection = normalize(normalMatrix * cross(p, east));
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform sampler2D terrain;
      uniform vec2 texel;
      uniform float phase;
      uniform vec3 ocean, lowland, highland, contourInk;
      varying vec3 spherePosition;
      varying vec3 surfaceNormal, viewDirection, eastDirection, northDirection;
      void main() {
        // Compute longitude per fragment: interpolating wrapped vertex UVs tears the date line.
        vec3 geo = normalize(spherePosition);
        vec2 atlasUv = vec2(atan(geo.x,geo.z)/6.28318530718+.5,asin(clamp(geo.y,-1.,1.))/3.14159265359+.5);
        vec3 sampleData = texture2D(terrain,atlasUv).rgb;
        float elevation = sampleData.r;
        float land = smoothstep(.22,.78,sampleData.g);
        float dx = texture2D(terrain,atlasUv+vec2(texel.x,0.)).r - texture2D(terrain,atlasUv-vec2(texel.x,0.)).r;
        float dy = texture2D(terrain,atlasUv+vec2(0.,texel.y)).r - texture2D(terrain,atlasUv-vec2(0.,texel.y)).r;
        vec3 n = normalize(surfaceNormal - land * (eastDirection * clamp(dx*7.,-.5,.5) + northDirection * clamp(dy*7.,-.5,.5)));
        vec3 key = normalize(vec3(-.78 + .24*sin(phase),.76 + .14*cos(phase),1.));
        vec3 halfLight = normalize(key + normalize(viewDirection));
        float light = max(dot(n,key),0.);
        float facing = max(dot(normalize(surfaceNormal),normalize(viewDirection)),0.);
        vec3 rock = mix(lowland,highland,smoothstep(.015,.66,elevation));
        // Adjacency-aware tones keep neighboring countries legible, without neon fills.
        float countryTone = sampleData.b;
        vec3 countryTint = mix(vec3(.82,.95,1.12),vec3(1.14,1.07,.91),countryTone);
        rock *= countryTint * mix(.79,1.13,countryTone);
        rock *= .42 + light * 1.35;
        rock += vec3(.16,.19,.22) * smoothstep(.51,.93,elevation) * light;
        // Contour traces follow the sourced elevation. Their contrast is deliberately low.
        float bands = abs(fract(elevation * 24.)-.5);
        float contour = (1.-smoothstep(.018,.07+fwidth(elevation)*20.,bands))*smoothstep(.035,.16,elevation);
        rock += contourInk * contour * .045;
        // A broad reflection tracks the eye as the globe turns. Fade at the limb
        // so the map remains readable behind the selected circuit and its route.
        float shine = pow(max(dot(n,halfLight),0.),38.);
        vec3 water = ocean * (.6 + light*1.65) + vec3(.012,.032,.055)*shine;
        vec3 color = mix(water,rock,land);
        float rim = pow(1.-clamp(facing,0.,1.),3.);
        color *= mix(.42,1.,smoothstep(.01,.48,facing));
        color += vec3(.07,.18,.29) * rim * (.22 + .78*light);
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(.999, 224, 144), material);
  globe.name = "obsidian-terrain-surface";
  return { globe, terrainTexture };
};