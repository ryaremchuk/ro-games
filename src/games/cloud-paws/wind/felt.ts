import * as T from 'three'
import tile from './thread.webp'

export async function textile() {
  const tex = await new T.TextureLoader().loadAsync(tile)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = 2
  return tex
}

// The three projections follow the model. No stretched UVs on the toy's ears.
export function fabric(
  texture: T.Texture,
  color: T.ColorRepresentation = 0xffffff,
  kind: 'wool' | 'linen' | 'earth' | 'toy' | 'water' = 'wool',
  clock = { value: 0 },
) {
  const m = new T.MeshLambertMaterial({ color })
  m.customProgramCacheKey = () => kind
  m.onBeforeCompile = (shader) => {
    shader.uniforms.fibre = { value: texture }
    shader.uniforms.riverTime = clock
    const vary = 'varying vec3 surface; varying vec3 pileNormal;\n'
    shader.vertexShader =
      vary +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
   surface=position;
   pileNormal=normal;
   #ifdef USE_INSTANCING
    vec3 scaleFabric=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    surface*=scaleFabric;
    pileNormal/=scaleFabric;
   #endif
   #include <project_vertex>`,
      )
    const road = kind === 'linen' || kind === 'earth'
    shader.fragmentShader =
      vary +
      'uniform float riverTime; uniform sampler2D fibre;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
   #include <color_fragment>

   vec3 coord=surface*${kind === 'toy' ? '1.46' : road ? '.336' : '.419'};
   ${
     road || kind === 'water'
       ? 'vec3 yarn=texture2D(fibre,coord.xz).rgb;'
       : `
   vec3 weights=pileNormal*pileNormal;
   weights*=weights;
   weights/=max(.000001,dot(weights,vec3(1.)));
   vec3 yarn=texture2D(fibre,coord.xz).rgb*weights.y+
       texture2D(fibre,coord.xy).rgb*weights.z+texture2D(fibre,coord.zy).rgb*weights.x;`
   }
   float tuft=${road ? 'dot(yarn,vec3(.18,.72,.10))' : 'dot(yarn,vec3(.72,.06,.22))'};
   ${
     kind === 'earth'
       ? `
   vec2 soil=surface.xz;
   vec3 grains=texture2D(fibre,soil*.117).rgb;
   float clay=texture2D(fibre,soil*.43).b;
   tuft=clamp(.48*grains.b+.27*clay+.25*yarn.r,.08,.97);
   float bank=abs(surface.x-(sin(-surface.z*.055)+.43*sin(-surface.z*.102))*2.6);
   diffuseColor.rgb*=mix(vec3(1.08,1.06,1.0),vec3(.6,.48,.36),smoothstep(1.32,2.49,bank+grains.b*.32));
   if(surface.z<=-20.&&mod(floor((-surface.z+4.)/8.),6.)>=3.&&mod(floor((-surface.z+4.)/8.),6.)<5.){
    float slat=floor(soil.y*1.75);
    float line=fract(soil.y*1.75);
    vec2 uv=vec2(soil.x*.051,soil.y*.94+slat*.277);
    float grain=texture2D(fibre,uv*.6).b;
    float vein=sin(uv.y*68.+grain*11.+sin(uv.x*10.))*.5+.5;
    tuft=.33*grain+.33*yarn.r+.18*vein+.08;
    diffuseColor.rgb=mix(vec3(.32,.095,.028),vec3(.77,.365,.126),.56+.24*sin(slat*21.41));
    diffuseColor.rgb*=.31+.69*smoothstep(.005,.046,min(line,1.-line));
   }
   `
       : ''
   }
   ${
     kind === 'water'
       ? `
    vec2 p=surface.xz;
    vec2 wave=vec2(p.x*.69,p.y*2.15);
    float ripple=texture2D(fibre, wave*.14 + vec2(.014,-.12)*riverTime).b;
    float flow=sin(p.x*2.1+1.2*sin(p.y*.77+riverTime*.94)+p.y*1.27);
    float shine=cos(wave.y*3.6+flow*3.+ripple*1.76-riverTime*2.34);
    float current=texture2D(fibre,wave*.052+vec2(.029,.04)*riverTime).b;
    tuft=.44+.16*tuft+.19*(ripple-.5);
    diffuseColor.rgb *= .78+.34*current+.14*flow;
    diffuseColor.rgb += vec3(.095,.44,.51)*smoothstep(.75,.98,shine)*smoothstep(.42,.91,current);
    `
       : ''
   }
   float dye=texture2D(fibre,surface.xz*.052+surface.y*.09).b;
   diffuseColor.rgb *= clamp(1.+(tuft-.5)*.99+(dye-.5)*.22,.57,1.43);
   ${
     kind === 'linen'
       ? `float panel=fract(-surface.z*.25);
    diffuseColor.rgb*=.94+.06*cos(surface.z*1.57)-.14*(1.-smoothstep(.0,.018,min(panel,1.-panel)));`
       : ''
   }
  `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
   #include <normal_fragment_maps>
   vec3 beforeNap=normal;
   vec2 bump=vec2(dFdx(tuft),dFdy(tuft));
   normal=normalize(normal+vec3(-bump* .37,0.));
  `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
   vec3 wo=normalize(vViewPosition);
   float rim=pow(max(0.,1.-abs(dot(beforeNap,wo))),3.);
   float backLight=clamp(dot(beforeNap,normalize(vec3(-.65,.48,-.42))),.0,1.);
   outgoingLight+=rim*(.08+.42*diffuseColor.rgb)*(.28+backLight*1.48)*(.35+tuft*1.6);
   outgoingLight+=.12*backLight*diffuseColor.rgb;
   #include <opaque_fragment>`,
        )
  }
  return m
}

// Single, padded silhouettes with rounded corners. The same stitch reads from either side.
function patch(tick: boolean) {
  const s = new T.Shape()
  if (tick) {
    s.moveTo(-0.49, 0.02)
    s.quadraticCurveTo(-0.4, 0.17, -0.29, 0.06)
    s.lineTo(-0.13, -0.1)
    s.lineTo(0.3, 0.34)
    s.bezierCurveTo(0.44, 0.47, 0.6, 0.29, 0.48, 0.16)
    s.lineTo(-0.015, -0.38)
    s.quadraticCurveTo(-0.13, -0.49, -0.24, -0.38)
    s.lineTo(-0.5, -0.12)
    s.quadraticCurveTo(-0.55, -0.06, -0.49, 0.02)
  } else {
    s.moveTo(-0.1, 0.34)
    s.quadraticCurveTo(0, 0.435, 0.1, 0.34)
    s.lineTo(0.49, -0.036)
    s.bezierCurveTo(0.595, -0.16, 0.44, -0.29, 0.32, -0.19)
    s.lineTo(0, 0.038)
    s.lineTo(-0.32, -0.19)
    s.bezierCurveTo(-0.44, -0.29, -0.595, -0.16, -0.49, -0.036)
    s.closePath()
  }
  return new T.ExtrudeGeometry(s, {
    depth: 0.052,
    bevelThickness: 0.036,
    bevelSize: 0.026,
    bevelSegments: 3,
    curveSegments: 6,
  })
}
// A stuffed, four-point collectible. A curved profile keeps the little
// sparkle legible against sunlit paths even at tablet scale.
function star() {
  const s = new T.Shape()
  s.moveTo(0, 0.92)
  for (let i = 0; i < 4; i++) {
    const a = (-i * Math.PI) / 2
    const point = (x: number, y: number): [number, number] => [
      x * Math.cos(a) - y * Math.sin(a),
      x * Math.sin(a) + y * Math.cos(a),
    ]
    s.bezierCurveTo(...point(0.2, 0.92), ...point(0.18, 0.4), ...point(0.39, 0.28))
    s.bezierCurveTo(...point(0.59, 0.14), ...point(0.92, 0.18), ...point(0.92, 0))
  }
  s.closePath()
  return new T.ExtrudeGeometry(s, {
    depth: 0.14,
    bevelSize: 0.06,
    bevelThickness: 0.1,
    bevelSegments: 2,
    curveSegments: 4,
  })
}

function glowDisc() {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `varying vec2 v; varying vec3 tint;
    void main(){v=uv*2.-1.; tint=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v; varying vec3 tint;
    void main(){float d=dot(v,v);gl_FragColor=vec4(tint, .84*pow(max(0.,1.-d),2.3));
      #include <colorspace_fragment>
    }`,
  })
  return mat
}
type Shape =
  | 'star'
  | 'light'
  | 'arrow'
  | 'check'
  | 'leaf'
  | 'egg'
  | 'bud'
  | 'small'
  | 'sprig'
  | 'distant'
  | 'stick'
  | 'box'
  | 'cone'
  | 'glow'
  | 'ring'
  | 'halo'
const colors = new Map<string, T.Color>()
const pos = new T.Vector3(),
  rot = new T.Quaternion(),
  size = new T.Vector3(),
  angles = new T.Euler(),
  matrix = new T.Matrix4()
const up = new T.Vector3(0, 1, 0),
  delta = new T.Vector3()
export const cream = '#fff0bc',
  gold = '#ffbc38',
  coral = '#e45145',
  teal = '#149b98',
  wood = '#904c31',
  plum = '#442438'
export class Loom {
  group = new T.Group()
  private camera?: T.PerspectiveCamera
  private readonly frustum = new T.Frustum()
  private readonly clip = new T.Matrix4()
  private readonly bound = new T.Sphere()
  // Test a whole flower bed or tree before building individual petals and stitches.
  inView(x: number, y: number, z: number, radius: number) {
    if (!this.camera) return true
    this.bound.center.set(x, y, z)
    this.bound.radius = radius
    return this.frustum.intersectsSphere(this.bound)
  }
  frame(camera: T.PerspectiveCamera) {
    camera.updateMatrixWorld()
    this.camera = camera
    this.frustum.setFromProjectionMatrix(
      this.clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
  }
  batches: Record<Shape, T.InstancedMesh>
  constructor(felt: T.Material) {
    const basic = new T.MeshBasicMaterial()
    const batch = (geom: T.BufferGeometry, n: number, lit = true, material = felt) => {
      const m = new T.InstancedMesh(geom, lit ? material : basic, n)
      m.frustumCulled = false
      m.receiveShadow = lit
      m.castShadow = lit
      m.count = 0
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      this.group.add(m)
      return m
    }
    const leaf = felt.clone()
    leaf.side = T.DoubleSide
    leaf.onBeforeCompile = felt.onBeforeCompile
    this.batches = {
      star: batch(star(), 32, false),
      light: batch(new T.PlaneGeometry(2, 2), 128, true, glowDisc()),
      arrow: batch(patch(false), 96, false),
      check: batch(patch(true), 8, false),
      leaf: batch(leafGeometry(), 4500, true, leaf),
      egg: batch(new T.SphereGeometry(1, 20, 14), 1800),
      distant: batch(new T.SphereGeometry(1, 12, 8), 1800),
      small: batch(new T.SphereGeometry(1, 6, 4), 7800),
      sprig: batch(leafGeometry(3, 2), 4500, true, leaf),
      bud: batch(new T.SphereGeometry(1, 10, 8), 6000),
      stick: batch(new T.CylinderGeometry(1, 1, 1, 8), 2200),
      box: batch(new T.BoxGeometry(), 3600),
      cone: batch(new T.ConeGeometry(1, 1, 28), 400),
      glow: batch(new T.SphereGeometry(1, 8, 6), 1000, false),
      ring: batch(new T.TorusGeometry(1, 0.067, 7, 36), 100),
      halo: batch(new T.TorusGeometry(1, 0.026, 6, 36), 100, false),
    }
    this.batches.light.castShadow = false
    this.batches.small.castShadow = false
    this.batches.distant.castShadow = false
    this.batches.sprig.castShadow = false
    this.batches.bud.castShadow = false
    this.batches.leaf.castShadow = false
  }
  begin() {
    this.camera = undefined
    for (const m of Object.values(this.batches)) m.count = 0
  }
  end() {
    for (const m of Object.values(this.batches)) {
      m.visible = !!m.count
      if (!m.count) continue
      for (const buf of [m.instanceMatrix, m.instanceColor!]) {
        buf.clearUpdateRanges()
        buf.addUpdateRange(0, m.count * buf.itemSize)
        buf.needsUpdate = true
      }
    }
  }
  private add(type: Shape, c: string) {
    const m = this.batches[type]
    if (m.count >= m.instanceMatrix.count) return
    let color = colors.get(c)
    if (!color) {
      color = new T.Color(c)
      colors.set(c, color)
    }
    m.setColorAt(m.count, color)
    m.setMatrixAt(m.count++, matrix.compose(pos, rot, size))
  }
  shape(
    type: Shape,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    rz = 0,
    ry = 0,
    rx = 0,
  ) {
    if (this.camera) {
      // Keep a margin for stems, large curved meshes and off-screen shadow casters.
      const span = Math.max(w, h, d)
      const fine = type === 'bud' || type === 'leaf' || type === 'glow'
      if (!this.inView(x, y, z, span * 1.48 + (fine ? 0.25 : 3.5))) return
      if (fine || type === 'egg') {
        const depth = this.frustum.planes[5].distanceToPoint(this.bound.center)
        if (fine && span < depth * 0.0011) return
        if (type === 'leaf' && span < depth * 0.055) type = 'sprig'
        if (type === 'bud' && span < depth * 0.021) type = 'small'
        if (type === 'egg') {
          if (span < depth * 0.012) type = 'small'
          else if (depth > 26 || span < depth * 0.045) type = 'distant'
        }
      }
    }
    pos.set(x, y, z)
    size.set(w, h, d)
    rot.setFromEuler(angles.set(rx, ry, rz, 'YXZ'))
    this.add(type, c)
  }
  cord(c: string, r: number, x: number, y: number, z: number, a: number, b: number, d: number) {
    pos.set((x + a) / 2, (y + b) / 2, (z + d) / 2)
    delta.set(a - x, b - y, d - z)
    size.set(r, delta.length(), r)
    rot.setFromUnitVectors(up, delta.normalize())
    this.add('stick', c)
  }
}

// A curled, cupped leaf, with a raised midrib. Local Y follows the stem.
function leafGeometry(rows = 7, cols = 4) {
  const p: number[] = [],
    idx: number[] = []
  for (let j = 0; j <= rows; j++) {
    const f = j / rows,
      span = Math.sin(f * Math.PI) ** 0.68
    for (let c = 0; c <= cols; c++) {
      const x = (2 * c) / cols - 1
      p.push(
        x * span + 0.17 * f * f,
        f,
        0.24 * span * Math.abs(x) + 0.44 * f * f - 0.1 * Math.sin(f * 5),
      )
      const k = j * (cols + 1) + c
      if (c && j) idx.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
