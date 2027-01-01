import { expect, test } from 'vitest'
import { clanNameOk, codeIn, placed, readClans, readFound } from './clan'
import { FIRST } from './banner'
import { readPlayer, type Player } from './standing'

const id = '11111111-1111-1111-1111-111111111111'
test('a code is found in whatever was pasted', () => {
  for (const t of ['0a1b2c3d4e', ' 0A1B2C3D4E ', '0a1b2 c3d4e', 'https://streakbound.com/?clan=0a1b2c3d4e&invite=abcd2345', 'Join us: https://streakbound.com/?invite=x&clan=0a1b2c3d4e']) expect(codeIn(t)).toBe('0a1b2c3d4e')
  for (const t of ['', 'hello', '0a1b2c3d4', '0a1b2c3d4ef', 'https://streakbound.com/?clan=0a1b2c3d4eff', 'https://streakbound.com/']) expect(codeIn(t)).toBeNull()
})
test('names of clans', () => {
  for (const n of ['The Oaks', "Bob's Axes", 'Up-and-at-em', 'Team 5']) expect(clanNameOk(n)).toBe(true)
  for (const n of ['ab', ' Oaks', 'a  b', '12345', '<b>Oaks', 'this name is far too long for it']) expect(clanNameOk(n)).toBe(false)
})
test('rubbish from others is left out', () => {
  expect(readClans(null)).toEqual({ mine: [], calls: [] }); expect(readFound(null)).toBeNull()
  expect(readClans({ mine: [null, 5, { id, name: '<img>' }, { id: 'x', name: 'Oaks' }, { id, name: 'Oaks', code: 'zz', leads: 'yes', members: -4, leader: 7 }], calls: [{ id, name: 'Elms', by: '<b>' }, { id, name: 'Elms', by: 'Ann', members: 3 }] }))
    .toEqual({ mine: [{ id, name: 'Oaks', code: '', leads: false, members: 0, leader: '', side: 'dawn', banner: FIRST.dawn, rating: 1000, battles: 0, wins: 0, best: 0, turn: null }], calls: [{ id, name: 'Elms', by: 'Ann', members: 3, side: 'dawn', banner: FIRST.dawn, rating: 1000, battles: 0 }] })
})
test('one side has places of its own', () => {
  const p = (name: string, race: string, renown: number, place: number) => readPlayer({ name, race, renown, place }) as Player, rows = [p('Ann', 'elf', 9, 1), p('Bob', 'orc', 8, 2), p('Cid', 'orc', 8, 2), p('Dot', 'orc', 1, 4)]
  expect(placed(rows, 'maw', 'renown').map(x => x.place + x.name)).toEqual(['1Bob', '1Cid', '3Dot']); expect(placed(rows, null, 'renown')).toBe(rows)
})
