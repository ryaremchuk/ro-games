import type { GiftKind } from './course'

export const graphite = '#514657'
export const pencilColors = ['#d88371', '#6eaaa3', '#d4a34b', '#9b87bb', '#78a1b6'] as const

export function createPaperInk(ctx: CanvasRenderingContext2D) {
  const paths = new Map<string, Path2D>()

  function shape(
    commands: string,
    fill: string | CanvasGradient,
    weight = 0.022,
    stroke = graphite,
  ) {
    let path = paths.get(commands)
    if (!path) {
      path = new Path2D(commands)
      paths.set(commands, path)
    }
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill(path)
    }
    if (weight <= 0) return
    ctx.strokeStyle = stroke
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = weight
    ctx.stroke(path)
  }

  function ellipse(x: number, y: number, rx: number, ry: number, fill: string) {
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
  }

  function place(x: number, y: number, size: number, angle = 0, mirror = 1) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(size * mirror, size)
  }

  const end = () => ctx.restore()

  function star(color = '#f5d98e') {
    shape(
      'M0 -.52 Q.07 -.51 .136 -.165 L.46 -.142 Q.51 -.12 .46 -.071 L.218 .138 L.302 .44 Q.3 .49 .25 .461 L0 .278 L-.27 .46 Q-.315 .487 -.303 .431 L-.216 .139 L-.466 -.07 Q-.512 -.115 -.46 -.143 L-.139 -.172Z',
      color,
      0.025,
    )
    shape(
      'M-.33 -.06 L-.2 -.041 M-.19 .282 L-.15 .217 M.076 -.293 L.089 -.248',
      '',
      0.019,
      '#fff9e4',
    )
  }

  function bird(color = '#f3c9b9') {
    shape('M-.54 .075 L.47 -.35 L.241 .298 L-.041 .124 L-.226 .352 L-.244 .139Z', '#b99fba31', 0)
    shape('M-.56 .009 L.535 -.392 L.22 .272 L-.073 .072 L-.251 .279 L-.259 .094Z', color)
    shape('M-.259 .094 L.535 -.392 L-.073 .072 L-.251 .279Z', '#ece0edbe', 0.016)
    shape('M.531 -.388 L.22 .272 L-.074 .072', '#fff7e7aa', 0.014)
    shape('M-.512 .013 L-.431 .003 M.293 -.159 L.392 -.272', '', 0.014, '#fff8e8')
  }

  function flower(color: string) {
    shape(
      'M.005 .028 C-.01 -.138 .101 -.296 .137 -.524 M.067 -.108 Q-.2 -.348 -.291 -.213 Q-.218 -.085 .066 -.091 M.092 -.222 Q.213 -.424 .346 -.321 Q.281 -.191 .093 -.213',
      '#adbea43d',
      0.025,
    )
    shape(
      'M.143 -.503 C.073 -.484 .007 -.525 .014 -.593 Q.011 -.654 .077 -.655 Q.047 -.727 .112 -.754 Q.179 -.773 .194 -.711 Q.25 -.747 .293 -.694 Q.323 -.639 .25 -.611 Q.261 -.554 .222 -.524 Q.182 -.491 .143 -.503Z',
      color,
      0.022,
      '#8d7579',
    )
    ellipse(0.148, -0.62, 0.047, 0.048, '#fff0c9')
  }

  function gift(kind: GiftKind) {
    if (kind === 'apple') {
      shape(
        'M-.013 -.293 C-.344 -.405 -.575 -.154 -.444 .185 C-.35 .421 -.208 .51 -.036 .403 C.143 .54 .322 .393 .438 .135 C.559 -.143 .321 -.433 -.013 -.293Z',
        '#efab9a',
        0.043,
      )
      shape(
        'M-.019 -.285 Q.071 -.398 .003 -.497 M.046 -.327 Q.13 -.557 .363 -.485 Q.292 -.323 .046 -.327Z',
        '#b6c591',
        0.035,
      )
      shape('M-.283 -.215 Q-.387 -.125 -.344 -.041', '', 0.054, '#fff1cf')
    } else if (kind === 'berries') {
      shape(
        'M-.075 -.228 Q-.012 -.452 .196 -.483 M-.01 -.318 Q-.193 -.489 -.317 -.42 Q-.274 -.26 -.01 -.318Z',
        '#a6bf9e',
        0.035,
      )
      for (const [x, y] of [
        [-0.241, -0.117],
        [0.023, -0.135],
        [0.248, -0.09],
        [-0.151, 0.107],
        [0.11, 0.11],
        [-0.019, 0.319],
      ]) {
        ellipse(x, y, 0.209, 0.204, graphite)
        ellipse(x, y, 0.172, 0.166, '#c3aed8')
        ellipse(x - 0.061, y - 0.057, 0.043, 0.038, '#fff3e4')
      }
    } else {
      shape(
        'M.414 -.09 C.44 -.425 .165 -.497 -.105 -.455 C-.448 -.39 -.485 -.159 -.453 .122 C-.368 .449 -.083 .482 .173 .437 C.417 .349 .508 .118 .414 -.09Z',
        '#efd0a0',
        0.045,
      )
      for (const [x, y] of [
        [-0.205, -0.17],
        [0.153, -0.231],
        [0.03, 0.01],
        [0.2, 0.206],
        [-0.2, 0.232],
      ]) {
        ellipse(x, y, 0.065, 0.057, '#795866')
      }
    }
  }

  function roof(x: number, y: number, size: number, color: string) {
    place(x, y, size)
    shape('M-.48 0 L-.459 -.627 L.41 -.661 L.473 0Z', '#f6eced', 0.019)
    shape('M-.593 -.626 L.068 -1.106 L.52 -.673 L.438 -.606 L-.539 -.563Z', color, 0.021)
    shape('M-.131 -.011 L-.107 -.42 Q.001 -.534 .143 -.411 L.147 -.018Z', '#d9cbde', 0.017)
    shape(
      'M-.365 -.466 L-.231 -.473 L-.23 -.315 L-.371 -.308Z M.221 -.511 L.328 -.51 L.334 -.333 L.226 -.343Z',
      '#ffe4a3',
      0.013,
    )
    shape(
      'M-.52 -.646 L.067 -1.045 L.463 -.674 M-.428 -.13 L-.258 -.134 M.286 -.148 L.422 -.154',
      '',
      0.011,
      '#8f7891a0',
    )
    end()
  }

  function kite(color: string) {
    shape('M-.324 -.08 L.004 -.527 L.336 -.094 L-.013 .327Z', color)
    shape(
      'M.004 -.527 L-.013 .327 L-.324 -.08 L.336 -.094 M-.013 .327 Q-.282 .464 .09 .645 Q.203 .732 -.069 .866',
      '',
      0.017,
    )
    shape('M-.169 .51 L-.05 .464 L-.091 .585 M.018 .719 L.162 .685 L.141 .786', '#f4c2b1', 0.015)
  }

  return { shape, ellipse, place, end, star, bird, flower, gift, roof, kite }
}
