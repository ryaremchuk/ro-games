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

export const artUrls = { ...sharedArt, ...oceanArt, ...factoryArt, ...drummerArt } as const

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
    default:
      return sharedArt
  }
}

export type ArtKey = keyof typeof artUrls
export type StageArt = Record<ArtKey, HTMLImageElement>
