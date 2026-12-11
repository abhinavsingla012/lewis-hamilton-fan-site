// Coordinates are normalized to each source photograph, measured from top left.
// Each section describes centre, radii, projection and lean. The last is the helmet.
const suits = {
  ferrari: {
    light: "#ff3620",
    sections: [
      [.39,.066,.166,.077,.064], [.395,.162,.30,.069,.062],
      [.39,.324,.28,.226,.095], [.181,.324,.105,.17,.052,-.11],
      [.68,.344,.087,.193,.047,.32], [.368,.638,.16,.194,.08,-.22],
      [.44,.866,.102,.159,.057,.25], [.57,.613,.114,.168,.059],
      [.606,.832,.083,.154,.043,-.19], [.81,.61,.184,.109,.112],
    ],
  },
  mclaren: {
    light: "#ff7218",
    sections: [
      [.418,.114,.091,.082,.064], [.438,.235,.212,.067,.079],
      [.426,.348,.161,.184,.093], [.205,.302,.067,.119,.047,-.77],
      [.611,.315,.068,.134,.054,.12], [.35,.621,.085,.182,.07,.043],
      [.33,.871,.071,.145,.06,-.086], [.526,.62,.081,.182,.059,.134],
      [.562,.865,.074,.153,.057,.16], [.187,.407,.128,.089,.116],
    ],
  },
  mercedes: {
    light: "#0de8cd",
    sections: [
      [.397,.082,.178,.083,.058], [.443,.202,.292,.073,.066],
      [.45,.327,.244,.18,.096], [.159,.371,.081,.211,.046,-.36],
      [.744,.352,.083,.204,.048,.38], [.307,.617,.137,.173,.055],
      [.335,.809,.1,.142,.043,.31], [.535,.622,.144,.191,.08,.24],
      [.54,.864,.101,.145,.064,-.13], [.812,.626,.172,.101,.112],
    ],
  },
};

export function sculpt(THREE, era, aspect) {
  const mesh = new THREE.PlaneGeometry(aspect, 1, 112, 224);
  const { position, uv } = mesh.attributes;
  const { sections } = suits[era];
  for (let i = 0; i < position.count; i++) {
    let z = 0;
    for (const [x, y, w, h, depth, lean = 0] of sections) {
      const dy = 1 - uv.getY(i) - y;
      const r2 = ((uv.getX(i) - x - lean * dy) / w) ** 2 + (dy / h) ** 2;
      // Smooth union keeps the jacket behind the forearms and the visor convex.
      const d = depth * Math.exp(-1.08 * r2);
      const blend = Math.max(.018 - Math.abs(z - d), 0);
      z = Math.max(z, d) + blend * blend / .072;
    }
    position.setZ(i, z);
  }
  mesh.computeVertexNormals();
  return mesh;
}

export function portraitMaterial(THREE, era, texture) {
  const { sections, light } = suits[era];
  const { naturalWidth, naturalHeight } = texture.image;
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      photo: { value: texture },
      ink: { value: new THREE.Color(light) },
      neutralizeCyan: { value: era === "mclaren" ? 1 : 0 },
      sourceOffset: { value: new THREE.Vector2() },
      pixel: { value: new THREE.Vector2(1 / naturalWidth, 1 / naturalHeight) },
      helmet: { value: new THREE.Vector4(...sections.at(-1).slice(0, 4)) },
      head: { value: new THREE.Vector4(...sections[0].slice(0, 4)) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vNormal = normalMatrix * normal;
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec2 vUv;
      uniform sampler2D photo;
      uniform vec3 ink;
      uniform float neutralizeCyan;
      uniform vec2 pixel, sourceOffset;
      uniform vec4 helmet, head;

      float region(vec4 bounds) {
        vec2 local = (vec2(vUv.x, 1.-vUv.y) - bounds.xy) / bounds.zw;
        return 1. - smoothstep(.72, 1.06, length(local));
      }
      float luminance(vec3 c) { return dot(c, vec3(.2126,.7152,.0722)); }
      void main() {
        vec4 tex = texture2D(photo, vUv);
        if (tex.a < .09) discard;
        float face = region(head);
        float shell = region(helmet);
        vec2 dx = vec2(pixel.x, 0.);
        vec2 dy = vec2(0., pixel.y);
        vec4 l = texture2D(photo, vUv - dx);
        vec4 r = texture2D(photo, vUv + dx);
        vec4 t = texture2D(photo, vUv + dy);
        vec4 b = texture2D(photo, vUv - dy);
        float interior = min(min(l.a,r.a),min(t.a,b.a));
        // Local contrast for seams and fabric, with a gentler response on skin.
        vec3 detail = tex.rgb - (l.rgb+r.rgb+t.rgb+b.rgb)*.25;
        vec3 base = max(vec3(0.), tex.rgb + clamp(detail,-.065,.065)*interior*mix(.55,.16,face));
        // The silver suit has cyan edges in the source. Suppress only
        // blue-green spill so that the blue sponsor lettering remains intact.
        float spill = min(base.g,base.b)-base.r;
        float cyan = smoothstep(.005,.065,spill)*(1.-smoothstep(.036,.16,abs(base.g-base.b)));
        base = mix(base,vec3(luminance(base))*vec3(1.13,.91,.79),cyan*neutralizeCyan);
        vec2 folds = vec2(luminance(l.rgb-r.rgb), luminance(b.rgb-t.rgb));
        vec3 n = normalize(vNormal + vec3(clamp(folds,-.22,.22)*(.39-.29*face),0.));
        vec3 key = normalize(vec3(-.66+.56*sourceOffset.x,.62-.42*sourceOffset.y,.86));
        float diffuse = clamp(dot(n,key),0.,1.);
        float gain = mix(.35+.84*diffuse, .94+.22*diffuse, face);
        vec3 color = base * gain;

        // A narrow strip box on the lacquer; grazing light on the inside of the
        // silhouette. No light is painted into the transparent background.
        vec3 reflection = reflect(vec3(0.,0.,-1.), n);
        float strip = exp(-72.*pow(abs(reflection.x+.42-.63*sourceOffset.x),2.)) * smoothstep(.0,.7,reflection.y);
        color += mix(ink,vec3(1.),.48)*strip*shell*.32;
        float rim = pow(max(dot(n,normalize(vec3(.97,.33-.45*sourceOffset.y,-.03+.16*sourceOffset.x))),0.),3.);
        float bevel = 1.-texture2D(photo, vUv+vec2(3.6,1.3)*pixel).a;
        float side = 1.-texture2D(photo, vUv+vec2(10.,3.)*pixel).a;
        float bounce = (rim*.25 + bevel*.34 + side*.085) * (1.-face*.59);
        // Bounce through the pale weave without lifting black stitching.
        color += base * ink * (.11 + .23*rim) * (1.-face);
        color = mix(color,ink,bounce*.64) + ink*bounce*.31;
        color *= .78+.22*interior;
        // Roll off pale panels before output to keep creases in the highlights.
        vec3 over = max(vec3(0.), color-.71);
        color = min(color,vec3(.71)) + over/(1.+over*2.3);
        gl_FragColor = vec4(color,smoothstep(.09,.86,tex.a));
        #include <colorspace_fragment>
      }`,
  });
}
