import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { residents } from './friends'
import ladyURL from './lady.glb?url'
import caterpillarURL from './caterpillar.glb?url'
import bunnyURL from './bunny.glb?url'
import whaleURL from './whale.glb?url'
import balloonURL from './balloon.glb?url'
import { Journey, clamp, ease, hubs, length } from './journey'
import type { Route } from './journey'
import { fabric, Loom, textile, coral, gold, cream, teal, wood } from './felt'
import { Pacing } from './pacing'
import { lens } from './lens'
import { details } from './details'
import { landscape, bend, hill, road, tangent } from './scenery'

const { sin, cos, PI } = Math
const palettes: Record<Route, [number, number, number, number, number]> = {
  garden: [0x69b5e5, 0xffeddb, 0xffe7c8, 0xfff0ed, 0xffecd9],
  whale: [0x679edf, 0xffdbca, 0xffe7c6, 0xffdfd8, 0xf2d2c5],
  balloon: [0x775fa8, 0xffad79, 0xffac63, 0xffbd92, 0xffdae2],
  forest: [0x372856, 0x997cc8, 0xffbfd7, 0xbccafa, 0x8975b3],
  river: [0x142853, 0x3f90b8, 0xffd197, 0x86bdff, 0x39739d],
}
const v = new T.Vector3()
const named = (o: T.Object3D, name: string) => o.getObjectByName(name)!
function clear(root: T.Object3D) {
  const materials = new Set<T.Material>()
  root.traverse((o) => {
    if (o instanceof T.Mesh) {
      if (o instanceof T.InstancedMesh) o.dispose()
      o.geometry.dispose()
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m)
    }
  })
  for (const m of materials) m.dispose()
}
// The glTF exporter splits each rigid part by dye. Batch those pieces with
// vertex colours, keeping each animated pivot (including eyes and legs) intact.
function stitch(root: T.Group, cloth: T.MeshLambertMaterial) {
  const parents: T.Group[] = []
  root.traverse((o) => {
    if (o instanceof T.Group) parents.push(o)
  })
  for (const parent of parents) {
    const parts = parent.children.filter(
      (part): part is T.Mesh<T.BufferGeometry, T.MeshStandardMaterial> =>
        part instanceof T.Mesh &&
        !part.children.length &&
        part.material instanceof T.MeshStandardMaterial &&
        part.material.emissive.getHex() === 0 &&
        part.material.side === T.FrontSide &&
        part.position.lengthSq() === 0 &&
        part.quaternion.w === 1 &&
        part.scale.x === 1 &&
        part.scale.y === 1 &&
        part.scale.z === 1,
    )
    if (parts.length < 2) continue
    const pieces = parts.map(({ geometry, material }) => {
      const g = geometry.clone()
      const colors = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
      for (let i = 0; i < colors.count; i++) material.color.toArray(colors.array, i * 3)
      g.setAttribute('color', colors)
      return g
    })
    const geometry = mergeGeometries(pieces)
    if (!geometry) continue
    const fused = new T.Mesh(geometry, cloth)
    parent.remove(...parts)
    parent.add(fused)
    for (const p of parts) {
      p.geometry.dispose()
      p.material.dispose()
    }
  }
}
export async function prepare(canvas: HTMLCanvasElement, game: Journey, signal: AbortSignal) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const loader = new GLTFLoader()
  const [tex, models] = await Promise.all([
    textile(),
    Promise.all(
      [bunnyURL, whaleURL, balloonURL, ladyURL, caterpillarURL].map(async (url) => {
        const data = await fetch(url, { signal })
        if (!data.ok) throw new Error('Model unavailable')
        return (await loader.parseAsync(await data.arrayBuffer(), '')).scene
      }),
    ),
  ])
  if (signal.aborted) {
    tex.dispose()
    models.forEach(clear)
    return
  }
  const [bunny, whale, balloon, lady, caterpillar] = models
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(48, 1, 0.08, 172)
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const film = lens(renderer, camera),
    felt = fabric(tex),
    loom = new Loom(felt)
  const clock = { value: 0 }
  const roads = new Map<Route, T.Mesh>()
  for (const r of ['garden', 'forest', 'river'] as const) {
    const material = fabric(
      tex,
      0xffffff,
      r === 'garden' ? 'earth' : r === 'river' ? 'water' : 'linen',
      clock,
    )
    material.vertexColors = true
    material.side = T.DoubleSide
    const m = road(r, material)
    scene.add(m)
    roads.set(r, m)
  }
  const clothing = new Map<T.MeshStandardMaterial, T.MeshLambertMaterial>()
  const cloth = fabric(tex, 0xffffff, 'toy')
  cloth.vertexColors = true
  for (const root of models) {
    stitch(root, cloth)
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      o.castShadow = o.receiveShadow = true
      if (o.material === cloth) return
      const old = o.material as T.MeshStandardMaterial
      if (!clothing.has(old)) {
        const m = fabric(tex, old.color, 'toy')
        m.emissive.copy(old.emissive)
        m.side = old.side
        clothing.set(old, m)
      }
      o.material = clothing.get(old)
    })
    scene.add(root)
  }
  const neighbours = residents(scene, lady, caterpillar)
  lady.visible = caterpillar.visible = false
  const family = [whale.clone(), whale.clone(), whale.clone()]
  scene.add(...family)
  const sky = new T.Mesh(
    new T.SphereGeometry(132, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { zenith: { value: new T.Color() }, horizon: { value: new T.Color() } },
      vertexShader:
        'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 zenith,horizon; varying vec3 ray;
   void main(){vec3 r=normalize(ray);
    float sun=max(0.,dot(r,normalize(vec3(-.36,.16,-1.))));
    vec3 c=mix(horizon,zenith,smoothstep(-.19,.16,r.y));
    c+=vec3(1.,.71,.38)*(.36*pow(sun,24.)+.45*pow(sun,180.)+smoothstep(.9972,.9986,sun));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`,
    }),
  )
  scene.add(loom.group, sky)
  const sun = new T.DirectionalLight(0xfff0d2, 2.08),
    fill = new T.HemisphereLight(0xfff6ee, 0xffc7b6, 1.94)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.radius = 1.4
  sun.shadow.intensity = 0.84
  Object.assign(sun.shadow.camera, {
    left: -12,
    right: 12,
    bottom: -12,
    top: 12,
    near: 0.1,
    far: 64,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.012
  sun.shadow.bias = -0.00035
  scene.add(fill, sun, sun.target)
  const lamps = [new T.PointLight(0xff9442, 0, 7), new T.PointLight(0x6afcff, 0, 7)]
  scene.add(...lamps)
  const pacing = new Pacing()
  const fog = (scene.fog = new T.Fog(0xfff6ef, 16, 83))
  function resize() {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(1750000 / (w * h))) * pacing.scale
    if (
      canvas.width === Math.floor(w * ratio) &&
      canvas.height === Math.floor(h * ratio) &&
      camera.aspect === w / h
    )
      return
    renderer.setDrawingBufferSize(w, h, ratio)
    camera.aspect = w / h
    film.resize()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  let facing = 0,
    peek = 0,
    spinning = 0,
    gait = 0
  const target = new T.Vector3(),
    eye = new T.Vector3()
  const get = (name: string) => named(bunny, name)
  const poses = ['L', 'R'].map((k) => ['ear', 'foot', 'arm', 'eye'].map((part) => get(part + k)))
  const passenger = (model: T.Object3D, t: number) => {
    for (const i of [-1, 1])
      named(model, i < 0 ? 'finL' : 'finR').rotation.z = i * 0.25 * sin(2.7 * t)
    named(model, 'tail').rotation.x = 0.23 * cos(2.7 * t)
  }
  function draw(dt: number) {
    // Preserve the outgoing render target until the portal has opened.
    if (game.age > 0.85 && pacing.sample(dt)) resize()
    const { time: t, route: r, distance: d, phase, age, air } = game
    clock.value = t
    const x = bend(r, d),
      y = hill(r, d),
      z = -d
    const nearHub =
      r === 'garden' ? Math.max(...hubs.map((h) => ease((15 - Math.abs(h + 2 - d)) / 10))) : 0
    const slope = tangent(r, d)
    const docked = air || r === 'river'
    const landing = docked && phase === 'prize' ? ease(age / 1.18) : 0
    const approach = docked ? ease((d - length(r) + 10) / 10) : 0
    const party = game.party,
      night = r === 'forest' || r === 'river'
    const hub = hubs[game.hub],
      gateX = bend('garden', hub + 3)
    const board =
      phase === 'depart' ? ease(age / 1.58) : phase === 'return' ? 1 - ease(age / 1.5) : 0
    const [top, bottom, direct, hem, mist] = palettes[r]
    sky.material.uniforms.zenith.value.setHex(top)
    sky.material.uniforms.horizon.value.setHex(bottom)
    fog.color.setHex(mist)
    fog.near = night ? 10 : 12
    fog.far = night ? 51 : air ? 88 : 69
    fill.color.setHex(hem)
    fill.intensity = night ? 1.88 : 1.62
    fill.groundColor.setHex(night ? 0xb596cc : 0xf7bfa7)
    sun.color.setHex(direct)
    sun.intensity = night ? 1.56 : 2.57
    sun.position.set(x - (air ? 10 : 7), y + (r === 'balloon' ? 6 : 12), z + (air ? -12 : -10))
    sun.target.position.set(x, y, z - 5)
    lamps.forEach((light, i) => {
      if (nearHub) {
        const h = d < 150 ? hubs[0] : hubs[1]
        light.position.set(bend(r, h + 3) + (i ? 3 : -3), hill(r, h + 3) + 1.06, -h - 2.76)
        light.color.setHex(i ? 0xff8b32 : 0x35ebff)
        light.intensity = nearHub * (8 + 2.4 * sin(3 * t + i))
        return
      }
      light.color.setHex(i ? 0x6afcff : 0xff9442)
      const u = Math.round((d + i * 4) / 8) * 8 - i * 4
      light.position.set(bend(r, u) + (i ? 2 : -2), hill(r, u) + 1.15, -u)
      light.intensity = night ? 12 * cos(((d - u) * PI) / 8) ** 2 : 0
    })
    for (const [key, m] of roads) m.visible = r === key
    loom.begin()
    neighbours(game)
    // A pair of real 3D boarding docks, sharing the same rig as the ride.
    const atDock = r === 'garden' && Math.abs(d - hubs[0]) < 46
    whale.visible = atDock || r === 'whale'
    balloon.visible = atDock || r === 'balloon'
    const bob = r === 'balloon' ? 0.19 * sin(1.51 * t) : 0.16 * sin(2.3 * t)
    // Translate the control vector through the actual curve, including reverse and strafing.
    const forward = game.auto ? 1 : game.forward
    const sideways = game.auto ? 0 : game.lateral
    const direction =
      forward || sideways ? Math.atan2(-sideways - slope * forward, forward) : game.heading
    const moving = phase === 'move' && game.speed > 0.03
    const desired = party
      ? PI + (docked ? 0.74 * landing : 0)
      : phase === 'depart'
        ? -game.returned * 1.05
        : phase === 'return'
          ? game.returned * 1.05
          : moving || game.auto
            ? direction
            : facing
    facing += Math.atan2(sin(desired - facing), cos(desired - facing)) * (1 - Math.exp(-dt * 12))
    if (atDock) {
      const a = bend(r, hubs[0] + 3),
        b = hill(r, hubs[0] + 3)
      whale.position.set(a - 4.94, b + 2.19 + bob, -hubs[0] - 5.6)
      balloon.position.set(a + 4.95, b + 0.38 + bob, -hubs[0] - 5.6)
      whale.rotation.z = 0
      balloon.rotation.set(0, 0, 0)
      whale.rotation.y = PI + 0.26 + 0.124 * sin(t * 1.54)
      whale.rotation.x = 0.041 * sin(t * 1.39)
      balloon.rotation.y = 0.11 * sin(t)
    }
    passenger(whale, t)
    for (const [i, m] of family.entries()) {
      m.visible = r === 'whale'
      if (!m.visible) continue
      const u = i === 0 ? 2.39 : 1.1
      m.scale.setScalar(u)
      m.position.set(
        bend(r, d + 15) + (i === 2 ? 1 : -1) * (17 + 3 * sin(t * 0.44 + i) + (i === 0 ? 3 : 0)),
        y + sin(t * 0.68 + i) * 3 - 1 + (i === 0 ? 3 : -1),
        z - 15 + sin(t * 0.34 + i) * 6,
      )
      m.rotation.y = sin(t * 0.32) * 0.43
      passenger(m, t + i)
    }
    const ride = r === 'whale' ? whale : balloon
    if (air) {
      ride.position.set(x + game.x, y + game.y + bob, z)
      const tilt = clamp((hill(r, d + 1) - hill(r, d - 1)) * 0.22 + game.vy * 0.034, -0.28, 0.28)
      ride.rotation.set(
        r === 'whale' ? tilt : -0.048 * cos(t * 2),
        party ? -Math.atan(slope) : facing,
        r === 'whale' ? 0.16 * sin(0.098 * d) + 0.038 * sin(t * 2) : 0.058 * sin(2 * t),
        'YXZ',
      )
      if (r === 'balloon') {
        const h = 0.24 + 0.38 * (1 - ease((t - game.firedAt) / 1.1))
        loom.shape(
          'glow',
          '#ffde66',
          ride.position.x,
          ride.position.y + 1.95,
          z,
          0.141,
          h * (1 + 0.12 * sin(t * 25)),
          0.141,
        )
      }
    }
    const feet = moving && !air && r !== 'river' && game.y < 0.08
    gait += dt * game.speed * 3.53
    const stride = feet ? sin(gait) : 0
    const breathe = sin(t * 3.6)
    peek =
      phase === 'ready' && !reduced
        ? ease(((age % 12) - 1.7) * 0.99) * (1 - ease(((age % 12) - 5) * 0.93))
        : Math.max(0, peek - 2.1 * dt)
    const lean = game.y > 0.15 || (landing > 0 && landing < 1) ? 0.42 : 0
    poses.forEach(([ear, foot, arm, eye], i) => {
      const sign = i ? 1 : -1
      ear.rotation.x = 0.12 * sin(t * 4 + i * 0.41) + lean + Math.abs(stride) * 0.21 + peek * 0.12
      ear.rotation.z = sign * (0.046 * sin(t * 3) + lean * 0.4)
      arm.rotation.z =
        sign *
        (0.09 * sin(t * 3) +
          lean +
          (party ? 1.06 : 0.12) +
          peek * (i ? 1.22 + sin(13 * t) * 0.33 : 0.28))
      arm.rotation.x = -stride * sign * 0.65
      foot.rotation.x = stride * sign * 0.61
      foot.position.z = sign * 0.126 * stride
      eye.scale.y = 0.065 + 0.935 * ease(Math.abs((t % 3.6) - 1.9) * 8)
    })
    spinning += dt * (moving ? 4.4 : 1.23)
    get('pinwheel').rotation.z = spinning
    get('ribbon').rotation.z = 0.175 * sin(t * 5)
    for (const [i, k] of ['Sky', 'Glow'].entries()) {
      get('gear' + k).visible = game.wear === i && game.reward > 0
      get('hat' + k).visible = game.wear === i && game.reward > 1
    }
    const yaw = peek * 2.82 + (1 - peek) * facing
    const bow = ease(Math.min((1.57 - game.duck) * 10, game.duck * 7))
    bunny.scale.set(
      1 + 0.07 * bow,
      1 - 0.51 * bow + 0.017 * breathe + 0.025 * Math.abs(stride),
      1 + 0.16 * bow,
    )
    const second = clamp((t - game.doubleAt) / 0.61, 0, 1)
    bunny.rotation.set(
      0.062 * Number(feet) - 0.26 * bow + (air && !party ? ride.rotation.x : 0),
      yaw + (reduced ? 0 : 2 * PI * ease(second)),
      0.049 * stride + (air && !party ? ride.rotation.z : 0),
      'YXZ',
    )
    let by = y + game.y + (air ? bob : 0) + 0.098 * Math.abs(stride) + 0.029 + 0.019 * sin(t * 3.1)
    if (phase === 'fall') {
      if (game.impact) {
        by += 0.83 * sin(PI * ease(age / 0.87))
        bunny.rotation.x = -0.31 * sin(age * PI)
        bunny.rotation.z = 0.19 * sin(age * 12)
      } else {
        by -= 7 * age * age
        bunny.rotation.z = age * 5
      }
    }
    if (party) by += 0.53 * Math.abs(sin(age * 4)) * (docked ? landing : 1)
    bunny.position.set(x + game.x, by, z)
    if (game.impact && phase === 'fall') bunny.position.z += 0.92 * ease(age / 0.41)
    if (landing) {
      bunny.position.set(
        x + game.x * (1 - landing),
        by - (air ? bob : 0) * landing + sin(landing * PI) * 1.88 - 0.075 * landing,
        z - 4.33 * landing,
      )
    }
    if (board) {
      const dock =
        game.hub === 0
          ? (game.returned > 0 ? balloon : whale).position
          : v.set(gateX + game.returned * 5.06, y + (game.returned < 0 ? 3.18 : 0.42), -hub - 5)
      bunny.position.lerp(dock, board)
      bunny.position.y += sin(board * PI) * 2.16
    }
    const p = loom.shape.bind(loom)
    if (r === 'river') {
      const water = y + game.y + 0.033 * sin(t * 3.2)
      const angle = party ? -Math.atan(slope) : facing
      function raft(
        shape: Parameters<Loom['shape']>[0],
        c: string,
        u: number,
        h: number,
        w: number,
        sx: number,
        sy = sx,
        sz = sx,
      ) {
        p(
          shape,
          c,
          x + game.x + cos(angle) * u + sin(angle) * w,
          water + h,
          z - sin(angle) * u + cos(angle) * w,
          sx,
          sy,
          sz,
          0,
          angle,
        )
      }
      raft('egg', wood, 0, 0.03, 0, 1.08, 0.23, 1.61)
      for (const side of [-1, 1]) {
        for (let i = -1; i <= 1; i++)
          raft('egg', wood, side * 0.86, 0.27, i * 0.712, 0.117, 0.125, 0.431)
        raft('stick', gold, side * 0.82, 0.46, -0.75, 0.057, 0.41, 0.057)
        raft('glow', cream, side * 0.82, 0.71, -0.75, 0.093)
      }
      for (let i = -2; i <= 2; i++)
        raft('box', i % 2 ? gold : coral, i * 0.33, 0.26, 0, 0.314, 0.089, 2.05)
      bunny.position.y += (0.314 + 0.033 * sin(t * 3.2)) * (1 - landing)
      for (let i = 0; i < 14; i++) {
        const n = (t * 0.94 + i / 14) % 1
        raft(
          'glow',
          cream,
          (i % 2 ? 1 : -1) * (0.71 + 0.59 * n),
          0.16 - game.y + 0.06 * sin(t * 7 + i),
          0.48 + 1.83 * n,
          0.076 * (1 - n),
        )
      }
    }
    if (second < 1) {
      for (let j = 0; j < 14; j++) {
        const a = j * 2.4 + second
        const radius = 0.32 + second * 0.83
        p(
          'glow',
          j % 2 ? cream : gold,
          bunny.position.x + radius * cos(a),
          bunny.position.y - second * 1.25 + 0.12 * sin(a * 3),
          z + radius * sin(a),
          0.097 * (1 - second),
        )
      }
    }
    if (feet && !game.air) {
      for (let i = 0; i < 7; i++) {
        const trail = (gait * 0.19 + i / 7) % 1
        p(
          'bud',
          night ? '#e3acea' : '#ffe5a4',
          bunny.position.x + 0.22 * sin(i * 33),
          y + 0.05 + 0.28 * sin(trail * PI),
          z + 0.28 + trail * 0.79,
          0.032 * (1 - trail),
        )
      }
    }
    if (party || phase === 'return' || (game.save > 0 && d >= game.save && d - game.save < 4)) {
      for (let i = 0; i < 62; i++) {
        const n = (t * 0.59 + i * 0.13) % 1
        p(
          'box',
          [coral, cream, gold, teal][i % 4],
          x + game.x + Math.sign(sin(i * 44)) * (0.75 + Math.abs(sin(i * 44)) * (1 + n * 2)),
          y + 4.72 * (1 - n),
          bunny.position.z + cos(i * 44) * 1.9,
          0.109,
          0.048,
          0.063,
          i + t * 6,
          t * 4,
        )
      }
    }
    const portrait = clamp((1.28 - camera.aspect) * 1.56, 0, 1)
    const zoom = nearHub * (1 + portrait * 3)
    const orbit = game.orbit && !reduced ? ease(d / 28) : 0
    const panorama = sin(orbit * PI) ** 2
    const balloonView = r === 'balloon' ? 1 : 0
    const whaleSweep =
      r === 'whale' && !reduced && game.auto ? sin(PI * clamp(d / 29, 0, 1)) ** 2 : 0
    const angle =
      2 * PI * orbit +
      0.69 * balloonView -
      0.99 * whaleSweep -
      Math.atan(slope) * (1 - panorama) * (air ? 0.64 : 0.27)
    const high = air ? 0 : ease((game.y - 1.4) / 4.8)
    const radius =
      (air ? 8.55 : 6.83) +
      5.19 * balloonView +
      zoom * 1.76 +
      panorama * 1.05 +
      whaleSweep * 2 +
      high * 1.82
    const cx = x + game.x * (0.91 - nearHub * 0.34)
    const base = y + (air ? game.y * 0.67 : Math.max(0, game.y - 0.65) * (0.39 + 0.38 * high))
    camera.fov =
      47 +
      portrait * 12 +
      high * 11 +
      panorama * 5 +
      nearHub * clamp((0.76 - camera.aspect) * 74, 0, 29)
    camera.updateProjectionMatrix()
    eye.set(
      cx + sin(angle) * radius,
      base + 3.74 + zoom * 0.37 + panorama * 1.18,
      z + cos(angle) * radius,
    )
    target.set(
      cx + (bend(r, d + 6) - x) * 0.16 * (1 - panorama),
      base + 0.71 + nearHub * 0.71 + panorama * (r === 'balloon' ? 2.09 : 0.58),
      z - 3.26 * (1 - panorama),
    )
    if (air) {
      target.y += 0.34
      eye.y += 0.58 - whaleSweep * 2.65
      target.y -= whaleSweep * 0.68
      target.z += whaleSweep * 2.38
    }
    if (r === 'balloon') {
      // Follow from the rear quarter, leaving the lantern corridor visible next to the canopy.
      eye.y += (1 - panorama) * 1.76
      target.y += (1 - panorama) * 1.44
      target.x += (1 - panorama) * 1.5
    }
    if (board) {
      eye.y += board * 1.1
      target.lerp(bunny.position, 0.82 * board)
      target.y += board * 0.78
    }
    if (approach) {
      const offset = r === 'river' ? 1.41 : 6.8
      eye.lerp(v.set(x + game.x * 0.64 + offset, y + 3.3, z + 5.7), approach)
      target.lerp(v.set(x + game.x * 0.6, y + 1.14, z - 1.98), approach)
    }
    if (party) {
      const a = ease(age / 1.4)
      eye.lerp(
        v.set(
          bunny.position.x + (docked ? 2.69 : sin(t * 0.6) * 0.69),
          y + 1.96,
          bunny.position.z + (docked ? 2.66 : 4.27),
        ),
        a,
      )
      target.lerp(v.set(bunny.position.x, y + 0.96, bunny.position.z), a)
    }
    if (peek > 0) {
      eye.lerp(v.set(x - 1.01, y + 1.49, z + 3.27), peek)
      target.lerp(v.set(x, y + 0.72, z), peek)
    }
    camera.position.copy(eye)
    camera.lookAt(target)
    sky.position.copy(eye)
    loom.frame(camera)
    landscape(loom, game)
    details(loom, game)
    loom.end()
    film.draw(
      scene,
      party ? 7 : air ? 24 : 15 + 3 * nearHub - 9 * peek,
      r,
      game.returned,
      dt,
      reduced,
    )
  }
  return {
    draw,
    dispose() {
      observer.disconnect()
      film.dispose()
      clear(scene)
      tex.dispose()
      sun.shadow.dispose()
      renderer.dispose()
    },
  }
}
