import { addStars, getStars, subscribeProgress } from '../../shared/progress'
import meadowCover from '../../launcher/art/cover-cloud-paws.webp'
import { sleepingIsland } from './sleepingIsland'
import type { Course } from './course'

export const GAME_ID = 'cloud-paws'

export interface Level {
  number: number
  title?: string
  cover?: string
  course?: Course
}

export const levels: readonly Level[] = [
  { number: 1, title: 'Сад під хмарами', cover: meadowCover, course: sleepingIsland },
  { number: 2 },
  { number: 3 },
  { number: 4 },
  { number: 5 },
  { number: 6 },
]

export const completedLevels = () => getStars(GAME_ID)
export const subscribeLevels = (change: () => void) => subscribeProgress(GAME_ID, change)

export function canPlay(level: Level, completed: number): level is Level & { course: Course } {
  return !!level.course && level.number <= completed + 1
}

export function recordCompletion(level: Level): void {
  if (level.course && level.number === completedLevels() + 1) addStars(GAME_ID)
}
