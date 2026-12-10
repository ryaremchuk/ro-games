import { expect, it } from 'vitest'
import { artEntries, FRIEND_ROSTER } from './art'
import { EPISODES } from './journey'
import { ALL_FOODS } from './logic'

it('ships a version of each playable sprite and backdrop with a unique texture key', () => {
  const names = artEntries().map(([name]) => name)
  expect(new Set(names).size).toBe(names.length)
  expect(names).toEqual(
    expect.arrayContaining([
      ...FRIEND_ROSTER.flatMap(({ art }) => [art, `${art}-bite`, `${art}-joy`]),
      ...EPISODES.map(({ id }) => `bg-${id}`),
      ...ALL_FOODS.map(({ id }) => `food-${id}`),
    ]),
  )
})
