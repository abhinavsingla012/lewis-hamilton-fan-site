import * as THREE from "three";

export const loadAtlasImage = () => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error("The terrain detail could not be loaded."));
  image.src = `/world-circuits/earth-terrain-${window.innerWidth <= 850 ? "2k" : "4k"}.png?countries=1`;
});

/** Public-domain elevation and a matching 50m land mask, not fictional terrain noise. */
export const createAtlasSurface = image => {
  const terrainTexture = new THREE.Texture(image);
  terrainTexture.colorSpace = THREE.NoColorSpace;
  terrainTexture.wrapS = THREE.RepeatWrapping;
  terrainTexture.minFilter = THREE.LinearMipmapLinearFilter;
  terrainTexture.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      terrain: { value: terrainTexture },
      texel: { value: new THREE.Vector2(1 / image.width, 1 / image.height) },
      ocean: { value: new THREE.Color("#060c14") },
      lowland: { value: new THREE.Color("#1b2d38") },
      highland: { value: new THREE.Color("#3c5057") },
      contourInk: { value: new THREE.Color("#4a7780") },
    },
    vertexShader: `
      varying vec3 spherePosition;
      varying vec3 surfaceNormal;
      varying vec3 viewDirection;
      varying vec3 eastDirection;
      varying vec3 northDirection;
      void main() {
        vec3 p = normalize(position);
        float longitude = atan(p.x, p.z);
        spherePosition = p;
        vec4 eye = modelViewMatrix * vec4(position, 1.);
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
        vec3 key = normalize(vec3(-.7,.85,1.1));
        float light = max(dot(n,key),0.);
        float facing = max(dot(normalize(surfaceNormal),normalize(viewDirection)),0.);
        vec3 rock = mix(lowland,highland,smoothstep(.015,.66,elevation));
        // Adjacency-aware tones keep neighboring countries legible, without neon fills.
        float countryTone = sampleData.b;
        vec3 countryTint = mix(vec3(.82,.95,1.12),vec3(1.14,1.07,.91),countryTone);
        rock *= countryTint * mix(.79,1.13,countryTone);
        rock *= .35 + light * .9;
        // Contour traces follow the sourced elevation. Their contrast is deliberately low.
        float bands = abs(fract(elevation * 24.)-.5);
        float contour = (1.-smoothstep(.018,.07+fwidth(elevation)*20.,bands))*smoothstep(.035,.16,elevation);
        rock += contourInk * contour * .045;
        vec3 color = mix(ocean * (.38 + light*.62),rock,land);
        // Depth comes from a darkening horizon. No white Fresnel or outer atmosphere shells.
        color *= mix(.18,1.,smoothstep(.01,.5,facing));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(.999, 128, 96), material);
  globe.name = "obsidian-terrain-surface";
  return { globe, terrainTexture };
};