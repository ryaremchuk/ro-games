import { describe, expect, it } from 'vitest'
import {
  DoubleSide,
  Matrix4,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  Vector3,
} from 'three'
import { Journey, branches, holeSize, holes, length, rings } from './journey'
import { bend, hill, landscape, road } from './scenery'
import { details } from './details'
import { Loom } from './felt'

describe('Wind garden scenery', () => {
  it('keeps a passing prop until it clears the camera and restores it after a turn', () => {
    const loom = new Loom(new MeshBasicMaterial())
    const cam = new PerspectiveCamera(48, 1, 0.08, 172)
    function frame() {
      loom.begin()
      loom.frame(cam)
      loom.shape('egg', '#ffffff', 0, 0, 0, 1)
      loom.shape('leaf', '#ffffff', 0, 0, -28, 0.18)
      loom.end()
    }
    cam.position.z = 1
    frame()
    expect(loom.batches.egg.count).toBe(1)
    expect(loom.batches.sprig.count).toBe(1)
    cam.position.z = -6
    frame()
    expect(loom.batches.egg.visible).toBe(false)
    cam.rotation.y = Math.PI
    frame()
    expect(loom.batches.egg.count).toBe(1)
    expect(loom.batches.sprig.visible).toBe(false)
  })

  it('puts the visible road lips at the same coordinates as both collision edges', () => {
    for (const route of ['garden', 'forest'] as const) {
      const surface = road(route, new MeshBasicMaterial({ side: DoubleSide }))
      const cast = new Raycaster()
      for (const a of holes(route)) {
        for (const side of [-1, 1]) {
          for (const offset of [-0.025, 0.025]) {
            const d = a + side * (holeSize(route, a) + offset)
            cast.set(new Vector3(bend(route, d), hill(route, d) + 1, -d), new Vector3(0, -1, 0))
            expect(cast.intersectObject(surface).length > 0).toBe(offset > 0)
          }
        }
      }
    }
  })
  it('keeps the passed ring open around the camera until the camera is through it', () => {
    const game = new Journey('auto', () => {})
    game.route = 'whale'
    const loom = new Loom(new MeshBasicMaterial())
    const first = rings[0]
    for (const behind of [0, 5, 9, 12]) {
      game.distance = first + behind
      loom.begin()
      landscape(loom, game)
      const pose = new Matrix4()
      // The same torus batch also contains round windows on the windmills.
      for (let i = 0; i < loom.batches.ring.count; i++) {
        loom.batches.ring.getMatrixAt(i, pose)
        if (pose.elements[14] === -first) break
      }
      expect(pose.elements[14]).toBe(-first)
      if (behind >= 5) expect(pose.elements[0]).toBeGreaterThan(10)
    }
  })
  it('has enough instance space for both sides of the camera and the foreground actors', () => {
    const game = new Journey('auto', () => {})
    const loom = new Loom(new MeshBasicMaterial())
    game.done = 15
    game.tap()
    for (const route of ['garden' as const, ...branches]) {
      game.route = route
      for (let d = 0; d <= length(route); d += 4) {
        game.distance = d
        loom.begin()
        landscape(loom, game)
        details(loom, game)
        for (const [name, mesh] of Object.entries(loom.batches)) {
          const spare = mesh.instanceMatrix.count - mesh.count
          const actorBudget = name === 'box' ? 70 : name === 'glow' ? 40 : 1
          if (spare < actorBudget) throw Error(route + ' ' + d + ' ' + name + ' spare=' + spare)
        }
      }
    }
  })
})
