import star from '../../shared/art/level-star.webp'
import { FRIENDS_PER_EPISODE } from './journey'

const ART_URLS = import.meta.glob('./art/*.{png,webp,jpg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

/** `art/<name>.<ext>` → its Phaser texture key. */
export function artKey(name: string): string {
  return `ftm-art-${name}`
}

/** All shipped art as [name, url] pairs for the scene's preload(). */
export function artEntries(): Array<[string, string]> {
  const entries: Array<[string, string]> = Object.entries(ART_URLS).map(([path, url]) => {
    const name = path.slice(path.lastIndexOf('/') + 1).replace(/\.(png|webp|jpg)$/, '')
    return [name, url]
  })
  return [...entries, ['star', star]]
}

export type FriendPose = 'rest' | 'bite' | 'joy'

export function friendArtKey(name: string, pose: FriendPose): string {
  return artKey(pose === 'rest' ? name : `${name}-${pose}`)
}

export interface FriendSpec {
  art: string
  /** Mouth center in body radii, measured from the bite frame. */
  mouthY: number
  faceX?: number
}

export const FRIEND_ROSTER: readonly FriendSpec[] = [
  { art: 'friend-0-bunny', mouthY: -0.32 },
  { art: 'friend-1-turtle', mouthY: -0.3 },
  { art: 'friend-2-puppy', mouthY: -0.2, faceX: 0.03 },
  { art: 'friend-3-kitten', mouthY: -0.16, faceX: -0.03 },
  { art: 'friend-4-dino', mouthY: -0.2 },
  { art: 'friend-5-fox', mouthY: -0.16, faceX: -0.05 },
  { art: 'friend-6-koala', mouthY: -0.15 },
  { art: 'friend-7-hippo', mouthY: -0.06, faceX: 0.07 },
  { art: 'friend-8-mouse', mouthY: -0.18 },
  { art: 'friend-9-bear', mouthY: -0.16 },
]

/** Stable look for a friend across sessions (mirrors journey.friendColor). */
export function friendSpec(episode: number, friendIndex: number): FriendSpec {
  return FRIEND_ROSTER[(episode * FRIENDS_PER_EPISODE + friendIndex) % FRIEND_ROSTER.length]
}
