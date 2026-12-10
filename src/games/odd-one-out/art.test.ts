import { expect, test } from 'vitest'
import { itemArt } from './art'
import { BANK } from './logic'

test('every puzzle piece and earned sticker has artwork', () => {
  for (const item of BANK) expect(itemArt(item.id), item.id).toBeTruthy()
})
