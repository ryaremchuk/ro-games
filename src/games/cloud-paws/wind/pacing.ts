// Only the offscreen render scale changes. Simulation time, field of view,
// touch coordinates and checkpoints always use the same units.
const scales = [1, 0.86, 0.74, 0.64]

export class Pacing {
  private tier = 0
  private seconds = 0
  private frames = 0
  private stable = 0
  private cooldown = 0.8
  private recovery = 8

  get scale() {
    return scales[this.tier]
  }

  sample(dt: number) {
    if (dt <= 0 || dt > 0.125) return false
    if (this.cooldown > 0) {
      this.cooldown -= dt
      return false
    }
    // Bound a single GC pause. Only repeated missed frames cost a quality step.
    this.seconds += Math.min(dt, 0.05)
    this.frames++
    if (this.seconds < 0.8) return false
    const mean = this.seconds / this.frames
    this.stable = mean < 0.0174 ? this.stable + this.seconds : 0
    this.frames = this.seconds = 0
    if (mean > 0.0185 && this.tier < scales.length - 1) {
      this.tier++
    } else if (this.tier > 0 && this.stable >= this.recovery) {
      this.tier--
      // Back off if a slower device cannot sustain the higher resolution.
      this.recovery = Math.min(60, this.recovery * 2)
    } else return false
    this.stable = 0
    this.cooldown = 0.6
    return true
  }
}
