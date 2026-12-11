import * as THREE from "three";

/** The packed atlas stores elevation, land coverage and country tone in RGB. */
export const createAtlasSurface = image => {
  const terrainTexture = new THREE.Texture(image);
  terrainTexture.colorSpace = THREE.NoColorSpace;
  terrainTexture.wrapS = THREE.RepeatWrapping;
  terrainTexture.minFilter = THREE.LinearMipmapLinearFilter;
  terrainTexture.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      phase: { value: 0 },
      pulse: { value: 0 },
      venue: { value: new THREE.Vector3(0, 0, 1) },
      terrain: { value: terrainTexture },
      texel: { value: new THREE.Vector2(1 / image.width, 1 / image.height) },
      ocean: { value: new THREE.Color() },
      lowland: { value: new THREE.Color() },
      highland: { value: new THREE.Color() },
      accent: { value: new THREE.Color() },
      foil: { value: new THREE.Color() },
    },
    vertexShader: `
      uniform sampler2D terrain;
      varying vec3 spherePosition, surfaceNormal, viewDirection;
      varying vec3 eastDirection, northDirection;
      void main() {
        vec3 p = normalize(position);
        float longitude = atan(p.x, p.z);
        spherePosition = p;
        vec2 coord = vec2(longitude/6.28318530718, asin(clamp(p.y,-1.,1.))/3.14159265359) + .5;
        // Borders are projected at 1.003; even the tallest peaks stay underneath.
        vec2 terrainRG = texture2D(terrain,coord).rg;
        vec4 eye = modelViewMatrix * vec4(position + p * terrainRG.r * terrainRG.g * .0037, 1.);
        surfaceNormal = normalize(normalMatrix * normal);
        viewDirection = -eye.xyz;
        vec3 east = vec3(cos(longitude),0.,-sin(longitude));
        eastDirection = normalize(normalMatrix * east);
        northDirection = normalize(normalMatrix * cross(p, east));
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform sampler2D terrain;
      uniform vec2 texel;
      uniform float phase, pulse;
      uniform vec3 ocean, lowland, highland, accent, foil, venue;
      varying vec3 spherePosition, surfaceNormal, viewDirection;
      varying vec3 eastDirection, northDirection;
      void main() {
        vec3 geo = normalize(spherePosition);
        vec2 uvMap = vec2(atan(geo.x,geo.z)/6.28318530718,asin(clamp(geo.y,-1.,1.))/3.14159265359)+.5;
        // Wrap the longitude derivative too, to prevent a blurred seam at 180°.
        vec2 du = dFdx(uvMap), dv = dFdy(uvMap);
        du.x -= round(du.x);
        dv.x -= round(dv.x);
        vec3 data = textureGrad(terrain,uvMap,du,dv).rgb;
        float land = smoothstep(.22,.78,data.g);
        vec2 stepUV = max(texel, .65*(abs(du)+abs(dv)));
        vec2 ex = vec2(stepUV.x,0.), ey = vec2(0.,stepUV.y);
        float dx = textureGrad(terrain,uvMap+ex,du,dv).r - textureGrad(terrain,uvMap-ex,du,dv).r;
        float dy = textureGrad(terrain,uvMap+ey,du,dv).r - textureGrad(terrain,uvMap-ey,du,dv).r;
        vec3 normalEye = normalize(surfaceNormal);
        vec3 eye = normalize(viewDirection);
        vec3 n = normalize(normalEye - clamp(dx*9.,-.9,.9)*eastDirection - clamp(dy*9.,-.9,.9)*northDirection);
        float facing = clamp(dot(normalEye,eye),0.,1.);
        vec3 key = normalize(vec3(-.94+.21*sin(phase),.82+.18*cos(phase),.68));
        vec3 halfLight = normalize(key + eye);
        float sun = max(0.,dot(normalEye,key));
        float diffuse = max(0.,dot(n,key));
        float spec = pow(max(0.,dot(n,halfLight)),24.);

        // Brushed relief with a softer shadow side and engraved elevation bands.
        vec3 rock = mix(lowland,highland,smoothstep(.05,.65,data.r)*.76);
        rock *= (.74 + .53*data.b) * (.37 + 1.12*diffuse);
        rock += foil * (.046*spec + .12*smoothstep(.52,.9,data.r)*diffuse);
        float contour = abs(fract(data.r*16.)-.5);
        float resolved = 1.-smoothstep(.012,.042,fwidth(data.r));
        rock *= 1.-.22*resolved*(1.-smoothstep(.015,.12,contour));

        // Fine dotted sampling pattern on land, latitude/longitude etched in the sea.
        vec2 cells = (uvMap-.5)*vec2(24.,12.);
        vec2 footprint = max((abs(du)+abs(dv))*vec2(24.,12.),vec2(.0001));
        vec2 edge = abs(fract(cells+.5)-.5)/footprint;
        float graticule = 1.-smoothstep(.05,.83,min(edge.x,edge.y));
        float density = max(footprint.x,footprint.y);
        float dots = 1.-smoothstep(.06,.255,length(fract(cells*18.+.5)-.5));
        rock += foil * dots * .053 * (1.-smoothstep(.009,.022,density));
        vec3 water = ocean * (.64+1.77*sun);
        water += foil*(.013*graticule*smoothstep(.12,.42,facing) + .024*pow(max(0.,dot(normalEye,halfLight)),13.));
        vec3 color = mix(water,rock,land);

        // Local illumination follows the selected circuit on the sphere itself.
        float dist = length(geo-venue);
        float sweep = 1.-smoothstep(.0,.006,abs(dist-.04-pulse*.21));
        color += accent * (.26*exp(-dist*15.) + .08*sweep*(1.-pulse)*smoothstep(0.,.09,pulse));
        float limb = 1.-facing;
        color *= .5+.5*smoothstep(.0,.64,facing);
        color += accent*(.045+.55*sun)*pow(limb,3.) + foil*(.13+.34*sun)*pow(limb,14.);
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(.999, 256, 160), material);
  globe.name = "obsidian-terrain-surface";
  return { globe, terrainTexture };
};
