import cat from '../animal-band/art/face-cat.webp'
import dog from '../animal-band/art/face-dog.webp'
import frog from '../animal-band/art/face-frog.webp'
import lion from '../animal-band/art/face-lion.webp'
import monkey from '../animal-band/art/face-monkey.webp'
import panda from '../animal-band/art/face-panda.webp'
import bear from '../odd-one-out/art/bear.webp'
import boat from '../odd-one-out/art/boat.webp'
import fireTruck from '../odd-one-out/art/fire-truck.webp'
import helicopter from '../odd-one-out/art/helicopter.webp'
import train from '../odd-one-out/art/train.webp'
import tractor from '../odd-one-out/art/tractor.webp'
import rocket from '../odd-one-out/art/rocket.webp'
import flower from '../../launcher/art/felt-flower.webp'
import leaf from '../../launcher/art/felt-leaf.webp'
import shell from '../../launcher/art/felt-shell.webp'
import star from '../../shared/art/level-star.webp'

export interface ArtSubject {
  key: string
  label: string
  /** Pastel felt mat behind the card illustration. */
  blob: string
  textureUrl: string
}

export const CARD_SUBJECTS: readonly ArtSubject[] = [
  { key: 'dog', label: 'Puppy', blob: '#FDEFC9', textureUrl: dog },
  { key: 'bear', label: 'Bear', blob: '#FCE3CC', textureUrl: bear },
  { key: 'cat', label: 'Cat', blob: '#FBDCEC', textureUrl: cat },
  { key: 'frog', label: 'Frog', blob: '#D9F0DB', textureUrl: frog },
  { key: 'lion', label: 'Lion', blob: '#FBEEDC', textureUrl: lion },
  { key: 'monkey', label: 'Monkey', blob: '#FCE3CC', textureUrl: monkey },
  { key: 'panda', label: 'Panda', blob: '#D2EFEE', textureUrl: panda },
  { key: 'train', label: 'Train', blob: '#D6E6FA', textureUrl: train },
  { key: 'fire-truck', label: 'Fire truck', blob: '#FBD9D7', textureUrl: fireTruck },
  { key: 'helicopter', label: 'Helicopter', blob: '#FBDCEC', textureUrl: helicopter },
  { key: 'tractor', label: 'Tractor', blob: '#D9F0DB', textureUrl: tractor },
  { key: 'boat', label: 'Boat', blob: '#D2EFEE', textureUrl: boat },
  { key: 'rocket', label: 'Rocket', blob: '#D6E6FA', textureUrl: rocket },
  { key: 'flower', label: 'Flower', blob: '#FDEFC9', textureUrl: flower },
  { key: 'leaf', label: 'Leaf', blob: '#D9F0DB', textureUrl: leaf },
  { key: 'shell', label: 'Shell', blob: '#FBEEDC', textureUrl: shell },
]

export const CARD_BACK_MARK: ArtSubject = {
  key: 'star',
  label: 'Star',
  blob: '#FFF1CD',
  textureUrl: star,
}
