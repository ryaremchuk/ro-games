import { mix } from './course'
import { footPose, plantBoot } from './hero'
import type { createPaperInk } from './paperInk'

interface PaperHeroPose {
  x: number
  feet: number
  height: number
  facing: 1 | -1
  distance: number
  time: number
  running: boolean
  airborne: boolean
  reduced: boolean
  ninja?: boolean
  mood?: 'startled' | 'happy'
  canopy?: number
  bank?: number
  floorAt?: (offset: number) => number
}

const outline = '#62464d'
const orange = '#f4c48b'
const cream = '#fff0d2'

export function createPaperHero(
  ctx: CanvasRenderingContext2D,
  ink: ReturnType<typeof createPaperInk>,
) {
  const { place, end, ellipse } = ink
  let previousTime: number | undefined
  let gait = 0
  let tuck = 0

  function shape(path: string, color: string, weight = 0.02, stroke = outline) {
    ink.shape(path, color, weight, stroke)
  }

  function parachute(open: number, hands: { x: number; y: number }[], torsoY: number) {
    const span = mix(0.16, 1, open)
    const height = mix(0.26, 1, open)
    const y = mix(-0.49, -1.34, open)
    const anchors = [-0.61, -0.23, 0.23, 0.61]
    ctx.save()
    ctx.globalAlpha = Math.min(1, open * 5)
    ctx.beginPath()
    for (const [index, anchor] of anchors.entries()) {
      const hand = hands[index < 2 ? 0 : 1]
      ctx.moveTo(anchor * span, y + (index === 0 || index === 3 ? 0.015 : 0.067) * height)
      ctx.lineTo(hand.x, hand.y + torsoY)
    }
    ctx.lineWidth = 0.016
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#76586e'
    ctx.stroke()

    ctx.translate(0, y)
    ctx.scale(span, height)
    shape(
      'M-.65 .017 C-.588 -.335 -.324 -.537 0 -.541 C.323 -.541 .604 -.306 .655 .022 Q.426 -.055 .238 .072 Q0 -.029 -.238 .072 Q-.414 -.045 -.65 .017Z',
      '#e3bad0',
      0.021,
      '#76586e',
    )
    shape(
      'M-.238 .072 C-.225 -.192 -.126 -.43 0 -.541 C.124 -.428 .226 -.193 .238 .072 Q0 -.029 -.238 .072Z',
      '#ffe4ae',
      0.017,
      '#9a6d7a',
    )
    shape(
      'M-.65 .017 C-.563 -.163 -.45 -.235 -.361 -.291 Q-.403 -.145 -.407 .012 Q-.522 -.04 -.65 .017Z M.65 .017 C.563 -.163 .45 -.235 .361 -.291 Q.403 -.145 .407 .012 Q.522 -.04 .65 .017Z',
      '#c99cbf93',
      0,
    )
    shape(
      'M-.518 -.171 Q-.387 -.389 -.139 -.462 M-.176 .016 Q-.161 -.125 -.108 -.229',
      '',
      0.022,
      '#fff3de',
    )
    ctx.restore()
  }

  function eye(x: number, y: number, size: number, blink: boolean) {
    place(x, y, size)
    if (blink) {
      shape('M-.044 .012 Q0 -.028 .043 .012', '', 0.018)
    } else {
      ellipse(0, 0, 0.044, 0.064, '#473143')
      ellipse(0.011, -0.019, 0.015, 0.017, '#fff7e2')
    }
    end()
  }

  return (pose: PaperHeroPose) => {
    const { x, feet, height: h, facing, time, reduced, floorAt, mood, ninja } = pose
    const canopy = pose.canopy ?? 0
    const delta = previousTime === undefined ? 1 / 60 : Math.max(0, time - previousTime)
    previousTime = time
    const ease = reduced ? 1 : 1 - Math.exp(-delta * 22)
    gait = mix(gait, pose.running && !pose.airborne && !reduced ? 1 : 0, ease)
    tuck = mix(tuck, pose.airborne ? 1 : 0, ease)
    const cycle = pose.distance * 1.8
    const stride = gait * Math.sin(cycle * Math.PI * 2)
    const bob = Math.abs(stride) * 0.022 + tuck * 0.017
    const blink = !reduced && !mood && time % 4.4 > 4.27

    place(x, feet, h, (pose.bank ?? 0) - (!reduced && !canopy ? tuck * 0.075 * facing : 0), facing)
    if (floorAt) ellipse(-0.035, 0.004, 0.36, 0.05, '#6e504424')

    const foot = (near: boolean) => {
      const step = footPose(cycle + (near ? 0.5 : 0), 0.138)
      const hip = { x: near ? -0.101 : 0.11, y: -0.15 - bob }
      const x = hip.x + step.x * gait + tuck * (near ? 0.13 : 0.08)
      const lift = step.lift * gait + tuck * (near ? 0.112 : 0.145)
      const sole = plantBoot(
        hip,
        x,
        (offset) => ((floorAt?.(offset * h * facing) ?? feet) - feet) / h - lift,
        0.05,
        0.206,
      )
      ctx.beginPath()
      ctx.moveTo(hip.x, hip.y)
      ctx.quadraticCurveTo(hip.x + 0.035, sole.y - 0.11, sole.x, sole.y - 0.065)
      ctx.lineCap = 'round'
      ctx.strokeStyle = outline
      ctx.lineWidth = 0.131
      ctx.stroke()
      ctx.strokeStyle = ninja ? (near ? '#393640' : '#302d35') : near ? orange : '#e4b288'
      ctx.lineWidth = 0.098
      ctx.stroke()
      place(sole.x, sole.y, 1, step.tilt * gait - tuck * 0.14)
      shape(
        'M-.097 -.058 C-.096 -.125 .004 -.104 .076 -.083 Q.15 -.067 .147 -.025 Q.133 .007 .046 .003 L-.046 .002 Q-.103 -.005 -.097 -.058Z',
        near ? '#edb17e' : '#dba482',
        0.017,
      )
      end()
    }

    const hands = [
      { x: mix(0.25 + stride * 0.094, -0.24, canopy), y: mix(-0.262, -0.39 + bob, canopy) },
      { x: mix(0.18 - stride * 0.079, 0.27, canopy), y: mix(-0.295, -0.389 + bob, canopy) },
    ]
    if (canopy > 0.01) parachute(canopy, hands, -bob)
    foot(false)
    ctx.translate(0, -bob)
    shape('M-.34 -.176 C-.521 -.134 -.528 -.334 -.412 -.347 Q-.332 -.356 -.28 -.269Z', '#ffe2b7')
    if (ninja) {
      place(-0.2, -0.385, 1, reduced ? 0 : (tuck + gait) * (0.2 + 0.13 * Math.sin(time * 11)))
      shape(
        'M.027 -.026 Q-.194 -.152 -.539 -.122 L-.476 -.049 L-.521 .014 Q-.231 .042 .033 .025Z',
        '#4b827f',
      )
      shape(
        'M.019 -.002 Q-.193 .024 -.42 .103 L-.363 .132 L-.375 .19 Q-.186 .098 .045 .031Z',
        '#386765',
      )
      end()
    }
    if (!canopy) {
      place(hands[0].x, hands[0].y, 1, -0.21 * stride)
      shape(
        'M-.132 -.075 Q-.054 -.127 .05 -.07 C.145 -.043 .12 .056 .061 .06 L-.104 .032Z',
        '#e8ae83',
        0.018,
      )
      end()
    }

    shape(
      'M-.192 -.724 C-.308 -.814 -.389 -.987 -.321 -1.034 Q-.233 -1.093 -.129 -.941 Q-.068 -.846 -.106 -.748Z',
      '#e2a87b',
    )
    shape(
      'M-.221 -.805 Q-.335 -.955 -.293 -.988 Q-.233 -1.003 -.169 -.89 Q-.125 -.816 -.157 -.792Z',
      '#efb0a5',
      0.012,
    )
    shape(
      'M-.057 -.742 C-.144 -.881 -.118 -1.107 -.013 -1.124 C.092 -1.142 .142 -.98 .103 -.882 L.046 -.74Z',
      orange,
    )
    shape(
      'M-.055 -.872 Q-.091 -.996 -.009 -1.074 Q.054 -1.117 .071 -1.014 Q.078 -.956 .033 -.868Z',
      '#ebb0a6',
      0.012,
    )

    shape(
      'M-.369 -.171 C-.423 -.289 -.378 -.433 -.205 -.501 C-.217 -.635 -.135 -.757 .021 -.791 C.181 -.831 .326 -.768 .373 -.654 Q.397 -.61 .4 -.569 C.471 -.564 .477 -.485 .434 -.436 Q.401 -.39 .29 -.368 C.298 -.245 .248 -.145 .139 -.102 C.039 -.055 -.288 -.066 -.369 -.171Z',
      orange,
      0.023,
    )
    shape(
      'M.164 -.477 Q.226 -.53 .303 -.503 Q.348 -.538 .418 -.53 C.472 -.516 .448 -.452 .411 -.424 Q.352 -.369 .264 -.383 C.189 -.379 .136 -.41 .164 -.477Z',
      cream,
      0,
    )
    shape(
      'M.213 -.353 C.225 -.258 .179 -.181 .089 -.148 Q.047 -.139 .01 -.161 Q.151 -.208 .157 -.299Z',
      '#ffe7ba',
      0,
    )
    shape('M-.123 -.672 Q-.068 -.742 .022 -.75', '', 0.017, '#fff0ca')
    if (ninja) {
      shape(
        'M-.365 -.177 C-.41 -.275 -.369 -.404 -.203 -.497 Q-.06 -.489 .278 -.368 C.298 -.242 .245 -.145 .132 -.105 C.026 -.064 -.287 -.077 -.365 -.177Z',
        '#393640',
        0.021,
      )
      shape(
        'M-.255 -.417 Q-.086 -.4 .168 -.153 M.23 -.258 Q-.03 -.19 -.293 -.213',
        '',
        0.019,
        '#5a5360',
      )
      shape(
        'M-.209 -.484 C-.226 -.639 -.147 -.755 .021 -.791 C.167 -.829 .319 -.772 .368 -.669 Q.223 -.719 .093 -.668 Q-.035 -.613 -.031 -.542 Q-.015 -.483 .096 -.449 Q-.053 -.425 -.209 -.484Z',
        '#302d35',
      )
      shape(
        'M-.126 -.542 Q.032 -.446 .446 -.483 Q.439 -.419 .308 -.369 Q.057 -.379 -.146 -.462Z',
        '#3a3640',
      )
      shape(
        'M-.137 -.708 Q.012 -.801 .152 -.777 M-.063 -.47 Q.177 -.407 .369 -.449',
        '',
        0.016,
        '#5d5462',
      )
      shape('M-.188 -.445 Q.081 -.347 .292 -.399 L.282 -.35 Q.128 -.306 -.216 -.388Z', '#4b827f')
      shape('M-.169 -.404 Q.042 -.347 .146 -.357', '', 0.013, '#83aca0')
    }
    eye(0.186, -0.602, 1, blink)
    eye(0.357, -0.598, 0.61, blink)
    ellipse(0.164, -0.507, 0.052, 0.027, '#e49890')
    ellipse(0.427, -0.539, 0.034, 0.019, '#946174')
    if (!ninja) {
      if (mood === 'startled') ellipse(0.367, -0.462, 0.026, 0.022, '#895363')
      else shape('M.31 -.466 Q.367 -.422 .415 -.473', '', 0.016, '#825363')
    }

    const near = hands[1]
    if (canopy > 0.01) {
      place(hands[0].x, hands[0].y, 1)
      shape(
        'M-.066 -.022 Q-.036 -.08 .028 -.073 C.087 -.06 .091 .02 .051 .052 Q-.032 .083 -.066 -.022Z',
        '#ecb17f',
        0.018,
      )
      end()
    }
    ctx.save()
    ctx.translate(near.x, near.y)
    ctx.rotate(stride * 0.24 - 0.29 * canopy)
    shape(
      'M-.134 -.036 C-.114 -.104 -.038 -.082 .032 -.065 Q.125 -.047 .125 .013 C.113 .073 .029 .081 -.037 .064 Q-.126 .057 -.134 -.036Z',
      orange,
      0.018,
    )
    ctx.restore()

    ctx.translate(0, bob)
    foot(true)
    end()
  }
}
