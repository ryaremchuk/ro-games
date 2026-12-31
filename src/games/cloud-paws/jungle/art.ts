import { artUrls } from '../art'
import forest from './forest.webp'
import dog from './dog.webp'
import elephant from './elephant.webp'
import lion from './lion.webp'
import roar from './roar.webp'
import hunter from './hunter.webp'
import monkey from './monkey.webp'
import banana from '../../feed-the-monster/art/food-banana.webp'
import star from '../../../shared/art/level-star.webp'

const { body, paw, foot, wing, flower, earth, grass, spark } = artUrls
export const sources = {
  forest,
  dog,
  elephant,
  lion,
  roar,
  hunter,
  monkey,
  banana,
  star,
  body,
  paw,
  foot,
  wing,
  flower,
  earth,
  grass,
  spark,
}
export type Art = Record<keyof typeof sources, HTMLImageElement>
export async function loadArt() {
  const art = {} as Art
  await Promise.all(
    (Object.keys(sources) as (keyof Art)[]).map(async (name) => {
      const image = new Image()
      image.src = sources[name]
      await image.decode()
      art[name] = image
    }),
  )
  return art
}
