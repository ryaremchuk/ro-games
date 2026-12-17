import { clamp, mix, smooth } from './course'
import type { stageDrawing } from './drawing'

const bursts = [
  { x: 0.18, y: 0.28, delay: 0, size: 0.24, color: '#ffcb64' },
  { x: 0.72, y: 0.23, delay: 0.12, size: 0.24, color: '#87f3dc' },
  { x: 0.45, y: 0.18, delay: 0.27, size: 0.2, color: '#ffa1d2' },
  { x: 0.89, y: 0.44, delay: 0.58, size: 0.17, color: '#ffd784' },
  { x: 0.08, y: 0.55, delay: 0.73, size: 0.16, color: '#a9c8ff' },
  { x: 0.53, y: 0.43, delay: 0.94, size: 0.22, color: '#bc9eff' },
  { x: 0.28, y: 0.53, delay: 1.25, size: 0.2, color: '#82e8da' },
  { x: 0.87, y: 0.18, delay: 1.55, size: 0.22, color: '#ffa7c4' },
  { x: 0.31, y: 0.2, delay: 1.92, size: 0.23, color: '#ffcf74' },
  { x: 0.59, y: 0.22, delay: 2.12, size: 0.25, color: '#95f2e3' },
]

export function createDrummerFireworks(
  ctx: CanvasRenderingContext2D,
  { sprite, thread }: ReturnType<typeof stageDrawing>,
) {
  return (width: number, height: number, age: number, reduced: boolean) => {
    if (age < 0) return
    const unit = Math.min(width, height)
    for (const [index, burst] of bursts.entries()) {
      const x = burst.x * width
      const y = burst.y * height
      const radius = burst.size * unit
      if (reduced) {
        if (index % 2 === 0) sprite('spark', x, y, unit * 0.068, unit * 0.068, 0.5, index)
        continue
      }

      const time = age - burst.delay
      if (time < -0.34 || time > 1.65) continue
      if (time < 0) {
        const travel = smooth(1 + time / 0.34)
        const trail = mix(height * 0.73, y, travel)
        thread(
          [
            [x, trail],
            [x, trail + unit * 0.042],
          ],
          burst.color,
          unit * 0.003,
        )
        continue
      }
      const t = clamp(time / 1.65)
      const expansion = 1 - (1 - t) ** 3
      const gravity = unit * 0.1 * t ** 2
      const fade = (1 - t) ** 0.75
      ctx.save()
      ctx.globalAlpha = fade
      ctx.lineCap = 'round'
      for (let ring = 0; ring < 2; ring++) {
        ctx.strokeStyle = ring === 0 ? burst.color : '#fff1bb'
        ctx.lineWidth = Math.max(1.2, unit * (ring === 0 ? 0.0042 : 0.0023))
        ctx.beginPath()
        const rays = ring === 0 ? 18 : 12
        for (let i = 0; i < rays; i++) {
          const angle = (i / rays) * 2 * Math.PI + index * 0.29 + ring * 0.13
          const speed = (0.78 + ((i * 7) % 11) * 0.028) * (ring === 0 ? 1 : 0.61)
          const spread = radius * speed * expansion
          const tail = spread * mix(0.64, 0.94, t)
          const dx = Math.cos(angle)
          const dy = Math.sin(angle)
          const tilt = ring === 0 ? 1 : 0.86
          ctx.moveTo(x + dx * tail, y + dy * tail * tilt + gravity * 0.88)
          ctx.lineTo(x + dx * spread, y + dy * spread * tilt + gravity)
        }
        ctx.stroke()
      }
      ctx.restore()
      for (let i = 0; i < 4; i++) {
        const angle = i * (Math.PI / 2) + index * 0.72
        const spread = radius * expansion * (0.88 - i * 0.1)
        const size = unit * mix(0.03, 0.015, t)
        sprite(
          'spark',
          x + Math.cos(angle) * spread,
          y + Math.sin(angle) * spread + gravity,
          size,
          size,
          0.5,
          angle + t,
          fade,
        )
      }
    }

    if (reduced || age > 4.9) return
    for (let i = 0; i < 42; i++) {
      const t = clamp((age - (i % 7) * 0.21) / 3.4)
      if (t === 0 || t === 1) continue
      const x = width * (((i * 67) % 101) / 101 + Math.sin(t * 9 + i) * 0.025)
      const y = height * (t * 1.06 - 0.05 - ((i * 11) % 7) * 0.038)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(i + t * 8)
      ctx.globalAlpha = Math.min(0.9, (1 - t) * 2)
      ctx.fillStyle = bursts[i % bursts.length].color
      ctx.fillRect(-unit * 0.005, -unit * 0.0021, unit * 0.01, unit * 0.0042)
      ctx.restore()
    }
  }
}
