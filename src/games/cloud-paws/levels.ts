import jungleCover from './jungle/cover.webp'
import windCover from './wind/cover.webp'
import { addStars, loadProgress, subscribeProgress } from '../../shared/progress'
import meadowCover from '../../launcher/art/cover-cloud-paws.webp'
import { sleepingIsland } from './sleepingIsland'
import { lanternSea } from './lanternSea'
import { paperCourse } from './paperCourse'
import { factoryCourse } from './factoryCourse'
import { drummerCourse } from './drummer'
import { shadowTheatre } from './shadowTheatre'
import { snowMammoth } from './snowMammoth'
import seaCover from './art/lantern-sea-cover.webp'
import paperCover from './art/paper-cover.webp'
import factoryCover from './art/factory-cover.webp'
import drummerCover from './art/bell-robot.webp'
import theatreCover from './art/shadow-theatre-cover.webp'
import snowCover from './art/snow-mammoth-cover.webp'
import type { Course } from './course'

export const GAME_ID = 'cloud-paws'

export interface Level {
  number: number
  title: string
  cover: string
  course: Course | 'wind' | 'jungle'
}

export const levels: readonly Level[] = [
  { number: 1, title: 'Сад під хмарами', cover: meadowCover, course: sleepingIsland },
  { number: 2, title: 'Море загублених ліхтариків', cover: seaCover, course: lanternSea },
  { number: 3, title: 'Альбом, що ожив', cover: paperCover, course: paperCourse },
  { number: 4, title: 'Фабрика великих роботів', cover: factoryCover, course: factoryCourse },
  { number: 5, title: 'Робот-дзвін', cover: drummerCover, course: drummerCourse },
  { number: 6, title: 'Театр кишенькових тіней', cover: theatreCover, course: shadowTheatre },
  { number: 7, title: 'Снігова майстерня мамонтів', cover: snowCover, course: snowMammoth },
  { number: 8, title: 'Куди зникає вітер', cover: windCover, course: 'wind' },
  { number: 9, title: 'Двоє в джунглях', cover: jungleCover, course: 'jungle' },
]

export const subscribeLevels = (change: () => void) => subscribeProgress(GAME_ID, change)

export function completedLevelMask(): number {
  const { data, stars } = loadProgress(GAME_ID)
  // Saves from before explicit completion tracking cannot include the drummer.
  return data.completedLevelMask ?? (1 << Math.min(stars, 4)) - 1
}

const levelBit = (level: Level) => 1 << (level.number - 1)

export function isComplete(level: Level, mask: number): boolean {
  return (mask & levelBit(level)) !== 0
}

export function recordCompletion(level: Level): void {
  const mask = completedLevelMask()
  if (!isComplete(level, mask)) addStars(GAME_ID, 1, { completedLevelMask: mask | levelBit(level) })
}
