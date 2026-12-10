import star from '../../shared/art/level-star.webp'
import dog from '../animal-band/art/face-dog.webp'
import cat from '../animal-band/art/face-cat.webp'
import frog from '../animal-band/art/face-frog.webp'
import chick from '../animal-band/art/face-chick.webp'

const ITEMS = import.meta.glob<string>('./art/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})

const FOOD = import.meta.glob<string>(
  '../feed-the-monster/art/food-{apple,green-apple,banana,orange,grapes,strawberry,watermelon,lemon,cookie,carrot}.webp',
  { eager: true, query: '?url', import: 'default' },
)

const SHARED: Record<string, string> = { star, dog, cat, frog, chick }
const FOOD_NAMES: Record<string, string> = {
  'apple-red': 'apple',
  'apple-green': 'green-apple',
  banana: 'banana',
  orange: 'orange',
  grapes: 'grapes',
  strawberry: 'strawberry',
  watermelon: 'watermelon',
  lemon: 'lemon',
  cookie: 'cookie',
  carrot: 'carrot',
}

export function itemArt(id: string): string {
  const url =
    ITEMS[`./art/${id}.webp`] ??
    SHARED[id] ??
    FOOD[`../feed-the-monster/art/food-${FOOD_NAMES[id]}.webp`]
  if (!url) throw new Error(`Odd One Out: missing artwork for ${id}`)
  return url
}
