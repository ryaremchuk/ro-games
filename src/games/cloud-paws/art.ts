import apple from '../feed-the-monster/art/food-apple.webp'
import berries from '../feed-the-monster/art/food-grapes.webp'
import cookie from '../feed-the-monster/art/food-cookie.webp'
import bear from '../feed-the-monster/art/friend-9-bear.webp'
import bearBite from '../feed-the-monster/art/friend-9-bear-bite.webp'
import bearJoy from '../feed-the-monster/art/friend-9-bear-joy.webp'
import turtle from '../feed-the-monster/art/friend-1-turtle.webp'
import turtleBite from '../feed-the-monster/art/friend-1-turtle-bite.webp'
import turtleJoy from '../feed-the-monster/art/friend-1-turtle-joy.webp'
import kitten from '../feed-the-monster/art/friend-3-kitten.webp'
import kittenBite from '../feed-the-monster/art/friend-3-kitten-bite.webp'
import kittenJoy from '../feed-the-monster/art/friend-3-kitten-joy.webp'
import spark from '../../shared/art/felt-spark.webp'
import type { Course, RoutePath } from './course'

const sharedArt = {
  meadow: new URL('./art/meadow.webp', import.meta.url).href,
  sky: new URL('./art/sky.webp', import.meta.url).href,
  grove: new URL('./art/grove.webp', import.meta.url).href,
  cave: new URL('./art/cave.webp', import.meta.url).href,
  moon: new URL('./art/moon.webp', import.meta.url).href,
  partyArch: new URL('./art/party-arch.webp', import.meta.url).href,
  observatory: new URL('./art/observatory.webp', import.meta.url).href,
  workshop: new URL('./art/workshop.webp', import.meta.url).href,
  orbit: new URL('./art/orbit.webp', import.meta.url).href,
  magma: new URL('./art/magma.webp', import.meta.url).href,
  body: new URL('./art/hero-body.webp', import.meta.url).href,
  astronaut: new URL('./art/hero-astronaut.webp', import.meta.url).href,
  miner: new URL('./art/hero-miner.webp', import.meta.url).href,
  rocket: new URL('./art/rocket.webp', import.meta.url).href,
  drill: new URL('./art/drill.webp', import.meta.url).href,
  balloon: new URL('./art/balloon.webp', import.meta.url).href,
  connector: new URL('./art/tunnel-connector.webp', import.meta.url).href,
  caveConnector: new URL('./art/cave-connector.webp', import.meta.url).href,
  pipeIcon: new URL('./art/pipe-rim.webp', import.meta.url).href,
  mainTrail: new URL('./art/main-trail.webp', import.meta.url).href,
  foot: new URL('./art/hero-foot.webp', import.meta.url).href,
  paw: new URL('./art/hero-paw.webp', import.meta.url).href,
  wing: new URL('./art/hero-wing.webp', import.meta.url).href,
  bramble: new URL('./art/bramble.webp', import.meta.url).href,
  mushroom: new URL('./art/mushroom.webp', import.meta.url).href,
  flag: new URL('./art/flag.webp', import.meta.url).href,
  mill: new URL('./art/mill.webp', import.meta.url).href,
  crystal: new URL('./art/crystal.webp', import.meta.url).href,
  flower: new URL('./art/flower.webp', import.meta.url).href,
  cloud: new URL('./art/cloud.webp', import.meta.url).href,
  waterfall: new URL('./art/waterfall.webp', import.meta.url).href,
  basket: new URL('./art/basket.webp', import.meta.url).href,
  grass: new URL('./art/grass-felt.webp', import.meta.url).href,
  honey: new URL('./art/honey-felt.webp', import.meta.url).href,
  blue: new URL('./art/blue-felt.webp', import.meta.url).href,
  earth: new URL('./art/earth-felt.webp', import.meta.url).href,
  plum: new URL('./art/plum-felt.webp', import.meta.url).href,
  fleece: new URL('./art/fleece.webp', import.meta.url).href,
  apple,
  berries,
  cookie,
  bear,
  bearBite,
  bearJoy,
  turtle,
  turtleBite,
  turtleJoy,
  kitten,
  kittenBite,
  kittenJoy,
  snail: new URL('./art/snail.webp', import.meta.url).href,
  whale: new URL('./art/whale.webp', import.meta.url).href,
  spark,
} as const

const oceanArt = {
  lagoon: new URL('./art/lagoon.webp', import.meta.url).href,
  jellyGarden: new URL('./art/jelly-garden.webp', import.meta.url).href,
  sunkenShip: new URL('./art/sunken-ship.webp', import.meta.url).href,
  lanternCity: new URL('./art/lantern-city.webp', import.meta.url).href,
  jellyfish: new URL('./art/jellyfish.webp', import.meta.url).href,
  ship: new URL('./art/ship.webp', import.meta.url).href,
  beacon: new URL('./art/beacon.webp', import.meta.url).href,
  reefWhale: new URL('./art/reef-whale.webp', import.meta.url).href,
  reefTurtle: new URL('./art/reef-turtle.webp', import.meta.url).href,
} as const

const factoryArt = {
  assemblyHall: new URL('./art/assembly-hall.webp', import.meta.url).href,
  testingHall: new URL('./art/testing-hall.webp', import.meta.url).href,
  liftTower: new URL('./art/lift-tower.webp', import.meta.url).href,
  dispatchHall: new URL('./art/dispatch-hall.webp', import.meta.url).href,
  bigRobot: new URL('./art/big-robot.webp', import.meta.url).href,
  patrolRobot: new URL('./art/patrol-robot.webp', import.meta.url).href,
  laserPost: new URL('./art/laser-post.webp', import.meta.url).href,
} as const

const drummerArt = {
  bellRobot: new URL('./art/bell-robot.webp', import.meta.url).href,
  bellHall: new URL('./art/bell-hall.webp', import.meta.url).href,
} as const

const theatreArt = {
  theatreStage: new URL('./art/theatre-stage-panorama.webp', import.meta.url).href,
  lampIdle: new URL('./art/theatre-lamp-idle.webp', import.meta.url).href,
  lampPressed: new URL('./art/theatre-lamp-pressed.webp', import.meta.url).href,
  lampBeam: new URL('./art/theatre-lamp-beam.webp', import.meta.url).href,
  shadowBridge: new URL('./art/theatre-shadow-bridge.webp', import.meta.url).href,
  shadowPad: new URL('./art/theatre-shadow-pad.webp', import.meta.url).href,
  shadowRamp: new URL('./art/theatre-shadow-ramp.webp', import.meta.url).href,
  shadowWide: new URL('./art/theatre-shadow-wide.webp', import.meta.url).href,
  spoon: new URL('./art/theatre-spoon.webp', import.meta.url).href,
  dragonHead: new URL('./art/theatre-dragon-head.webp', import.meta.url).href,
  dragonHeadShadow: new URL('./art/theatre-dragon-head-shadow.webp', import.meta.url).href,
  dragonBack: new URL('./art/theatre-dragon-back.webp', import.meta.url).href,
  dragonBackShadow: new URL('./art/theatre-dragon-back-shadow.webp', import.meta.url).href,
  dragonTail: new URL('./art/theatre-dragon-tail.webp', import.meta.url).href,
  dragonTailShadow: new URL('./art/theatre-dragon-tail-shadow.webp', import.meta.url).href,
  mouseIdle: new URL('./art/theatre-mouse-idle.webp', import.meta.url).href,
  mouseReach: new URL('./art/theatre-mouse-reach.webp', import.meta.url).href,
  marionettes: new URL('./art/theatre-mouse-marionettes.webp', import.meta.url).href,
  owl: new URL('./art/theatre-owl.webp', import.meta.url).href,
  swallow: new URL('./art/theatre-swallow.webp', import.meta.url).href,
  hedgehog: new URL('./art/theatre-hedgehog.webp', import.meta.url).href,
  owlSign: new URL('./art/theatre-entrance-owl.webp', import.meta.url).href,
  swallowSign: new URL('./art/theatre-entrance-swallow.webp', import.meta.url).href,
  miceSign: new URL('./art/theatre-entrance-mice.webp', import.meta.url).href,
  hedgehogSign: new URL('./art/theatre-entrance-hedgehog.webp', import.meta.url).href,
  theatreFinale: new URL('./art/theatre-finale-panorama.webp', import.meta.url).href,
  owlAttic: new URL('./art/theatre-owl-attic.webp', import.meta.url).href,
  mouseStorage: new URL('./art/theatre-mouse-storage.webp', import.meta.url).href,
  swallowBalcony: new URL('./art/theatre-swallow-balcony.webp', import.meta.url).href,
  hedgehogUnderstage: new URL('./art/theatre-hedgehog-understage.webp', import.meta.url).href,
  ladder: new URL('./art/theatre-ladder.webp', import.meta.url).href,
  fan: new URL('./art/theatre-fan.webp', import.meta.url).href,
  drum: new URL('./art/theatre-drum.webp', import.meta.url).href,
  stageEdge: new URL('./art/theatre-stage-edge.webp', import.meta.url).href,
  safetyNet: new URL('./art/theatre-safety-net.webp', import.meta.url).href,
  farCloth: new URL('./art/theatre-stage-far-cloth.webp', import.meta.url).href,
  valance: new URL('./art/theatre-stage-middle-valance.webp', import.meta.url).href,
  finaleCurtain: new URL('./art/theatre-finale-curtain.webp', import.meta.url).href,
  moonGarland: new URL('./art/theatre-moon-garland.webp', import.meta.url).href,
  feather: new URL('./art/theatre-feather.webp', import.meta.url).href,
  rattles: new URL('./art/theatre-rattles.webp', import.meta.url).href,
} as const

const snowArt = {
  snowWorkshop: new URL('./art/snow-workshop-arches.webp', import.meta.url).href,
  snowValley: new URL('./art/snow-finale-valley.webp', import.meta.url).href,
  snowRoll0: new URL('./art/snow-roll-0.webp', import.meta.url).href,
  snowRoll1: new URL('./art/snow-roll-1.webp', import.meta.url).href,
  snowRoll2: new URL('./art/snow-roll-2.webp', import.meta.url).href,
  snowRoll3: new URL('./art/snow-roll-3.webp', import.meta.url).href,
  driftIntact: new URL('./art/snow-snowbank-intact.webp', import.meta.url).href,
  driftBroken: new URL('./art/snow-snowbank-broken.webp', import.meta.url).href,
  snowCrust: new URL('./art/snow-snow-crust-edge.webp', import.meta.url).href,
  snowSidewall: new URL('./art/snow-snow-sidewall.webp', import.meta.url).href,
  giftBell: new URL('./art/snow-gift-bell.webp', import.meta.url).href,
  goatKid: new URL('./art/snow-goat-kid.webp', import.meta.url).href,
  arcticFox: new URL('./art/snow-arctic-fox.webp', import.meta.url).href,
  marmot: new URL('./art/snow-marmot.webp', import.meta.url).href,
  otter: new URL('./art/snow-otter.webp', import.meta.url).href,
  giantBody: new URL('./art/snow-mammoth-giant-body.webp', import.meta.url).href,
  giantEar: new URL('./art/snow-mammoth-giant-ear.webp', import.meta.url).href,
  giantTrunk: new URL('./art/snow-mammoth-giant-trunk.webp', import.meta.url).href,
  calfBody: new URL('./art/snow-mammoth-calf-body.webp', import.meta.url).href,
  calfEar: new URL('./art/snow-mammoth-calf-ear.webp', import.meta.url).href,
  calfTrunk: new URL('./art/snow-mammoth-calf-trunk.webp', import.meta.url).href,
  eyesOpenNear: new URL('./art/snow-mammoth-eyes-open-near.webp', import.meta.url).href,
  eyesOpenFar: new URL('./art/snow-mammoth-eyes-open-far.webp', import.meta.url).href,
  eyesClosedNear: new URL('./art/snow-mammoth-eyes-closed-near.webp', import.meta.url).href,
  eyesClosedFar: new URL('./art/snow-mammoth-eyes-closed-far.webp', import.meta.url).href,
  goatRidge: new URL('./art/snow-goat-ridge.webp', import.meta.url).href,
  foxRavine: new URL('./art/snow-fox-ravine.webp', import.meta.url).href,
  bellChute: new URL('./art/snow-bell-chute.webp', import.meta.url).href,
  warmTerrace: new URL('./art/snow-warm-terrace.webp', import.meta.url).href,
  entrySpiral: new URL('./art/snow-entry-spiral.webp', import.meta.url).href,
  freshDrift: new URL('./art/snow-fresh-drift.webp', import.meta.url).href,
  bypassShelf: new URL('./art/snow-bypass-shelf.webp', import.meta.url).href,
  chuteBells: new URL('./art/snow-chute-bells.webp', import.meta.url).href,
  terraceRail: new URL('./art/snow-terrace-rail.webp', import.meta.url).href,
  scarf: new URL('./art/snow-scarf.webp', import.meta.url).href,
  tassel: new URL('./art/snow-tassel.webp', import.meta.url).href,
  blanket: new URL('./art/snow-blanket.webp', import.meta.url).href,
  goatEntrance: new URL('./art/snow-entrance-goat.webp', import.meta.url).href,
  foxEntrance: new URL('./art/snow-entrance-fox.webp', import.meta.url).href,
  marmotEntrance: new URL('./art/snow-entrance-marmot.webp', import.meta.url).href,
  otterEntrance: new URL('./art/snow-entrance-otter.webp', import.meta.url).href,
} as const

export const artUrls = {
  ...sharedArt,
  ...oceanArt,
  ...factoryArt,
  ...drummerArt,
  ...theatreArt,
  ...snowArt,
} as const

export function stageArtUrls(
  theme: RoutePath['theme'],
  encounter?: Course['encounter'],
): Partial<typeof artUrls> {
  if (encounter === 'drummer') {
    const { body, paw, foot, wing, blue, spark, cloud, balloon } = sharedArt
    return {
      body,
      paw,
      foot,
      wing,
      blue,
      spark,
      cloud,
      balloon,
      bear,
      bearJoy,
      turtle,
      turtleJoy,
      kitten,
      kittenJoy,
      ...drummerArt,
    }
  }
  switch (theme) {
    case 'ocean':
      return { ...sharedArt, ...oceanArt }
    case 'factory':
      return { ...sharedArt, ...factoryArt }
    case 'paper':
      return {}
    case 'theatre':
      return { ...sharedArt, ...theatreArt }
    case 'snow':
      return { ...sharedArt, ...snowArt }
    default:
      return sharedArt
  }
}

export type ArtKey = keyof typeof artUrls
export type StageArt = Record<ArtKey, HTMLImageElement>
