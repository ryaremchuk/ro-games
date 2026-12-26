import * as T from 'three'
import { Journey, critters, obstacleX, hubs, length } from './journey'
import { bend, hill, rear } from './scenery'

const { sin, cos, PI } = Math
function rig(model: T.Group) {
  const figure = model.clone()
  const parts = (names: string[]) => names.map((name) => figure.getObjectByName(name)!)
  const legs = parts(['leg0L', 'leg1L', 'leg2L', 'leg0R', 'leg1R', 'leg2R'])
  const segments = parts(Array.from({ length: 6 }, (_, i) => 'segment' + i))
  return {
    figure,
    legs,
    segments,
    head: figure.getObjectByName('head')!,
    left: figure.getObjectByName('left')!,
    right: figure.getObjectByName('right')!,
  }
}
// A bounded pool per species; all copies share the original materials and geometry.
export function residents(scene: T.Scene, lady: T.Group, caterpillar: T.Group) {
  const bugs = Array.from({ length: 4 }, () => rig(lady))
  const friends = Array.from({ length: 6 }, () => rig(caterpillar))
  for (const { figure } of [...bugs, ...friends]) scene.add(figure)
  return (game: Journey) => {
    const { time: t, distance: d, route: r } = game
    let bi = 0,
      ci = 0
    for (const a of critters(r)) {
      if (a - d > 32 || a < d - rear(game)) continue
      const { figure, left, right, legs, head } = bugs[bi++]
      const helping = game.assisted(a)
      const walk = 1.62 * t + a
      const pace = helping ? 0 : Math.abs(cos(walk))
      const flap = (0.09 + 0.11 * pace) * (0.56 + 0.44 * sin(t * 14))
      left.rotation.z = -flap
      right.rotation.z = flap
      // Tripod gait, with the forward sweep above the ground and the return on it.
      const stride = walk * 11
      legs.forEach((leg, i) => {
        const phase = stride + (i % 2) * PI
        leg.rotation.x = pace * 0.55 * cos(phase)
        leg.position.y = 0.276 + pace * 0.105 * Math.max(0, sin(phase))
      })
      head.rotation.y = 0.18 * sin(3 * t + a)
      head.rotation.x = 0.092 * sin(6 * t + a)
      figure.visible = true
      figure.scale.setScalar(0.83)
      const side = a % 2 ? -1 : 1
      figure.position.set(
        bend(r, a) + (helping ? side * 1.79 : obstacleX(a, t)),
        hill(r, a) + 0.01 + 0.019 * pace * Math.abs(cos(stride)),
        -a,
      )
      figure.rotation.set(
        0.026 * sin(stride),
        PI + (helping ? side * 0.68 : 1.41 * Math.tanh(3 * cos(walk))),
        0.052 * sin(stride),
      )
    }
    const end = length(r)
    function guest(a: number, x: number, h: number, angle: number, phase: number) {
      const { figure, left, right, segments } = friends[ci++]
      figure.visible = true
      const step = sin(7 * t + phase)
      left.position.z = 0.036 * step
      right.position.z = -0.036 * step
      left.position.y = 0.125 + 0.047 * Math.max(0, cos(t * 7 + phase))
      right.position.y = 0.125 + 0.047 * Math.max(0, -cos(t * 7 + phase))
      segments.forEach((segment, i) => {
        const wave = 7 * t + phase - i * 0.83
        segment.position.y = [0.291, 0.392, 0.466, 0.324, 0.225, 0.242][i] + 0.064 * Math.sin(wave)
        segment.rotation.x = 0.17 * cos(wave)
      })
      const bounce = 0.031 * Math.abs(step)
      figure.position.set(x, h + bounce, -a)
      figure.rotation.set(0.051 * step, angle + 0.162 * sin(t * 2 + phase), 0.034 * cos(t * 6))
      figure.scale.set(0.83, 0.82 + bounce * 2, 0.87 - bounce)
    }
    if (!game.air && r !== 'river') {
      for (
        let j = Math.max(0, Math.floor((d - rear(game) - 5) / 18));
        j <= Math.floor(d / 18) + 2;
        j++
      ) {
        const a = j * 18 + 5
        if (
          a < d - rear(game) ||
          a > d + 30 ||
          end - a < 12 ||
          (r === 'garden' && hubs.some((x) => Math.abs(a - x) < 13))
        )
          continue
        if (r === 'garden' && [3, 4].includes(Math.floor((a + 4) / 8) % 6)) continue
        const side = j % 2 ? -1 : 1
        guest(
          a + sin(t + j) * 0.42,
          bend(r, a) + side * 2.83,
          hill(r, a) + 0.35,
          PI - side * 0.65,
          j,
        )
      }
    }
    if (d > end - 32)
      for (const i of [-1, 1])
        guest(
          end + (game.air || r === 'river' ? 5.3 : 1.31),
          bend(r, end) + i * 1.47,
          hill(r, end) - (game.air || r === 'river' ? 0.06 : 0),
          PI + i * 0.68,
          i * 0.61,
        )
    for (; bi < bugs.length; bi++) bugs[bi].figure.visible = false
    for (; ci < friends.length; ci++) friends[ci].figure.visible = false
  }
}
