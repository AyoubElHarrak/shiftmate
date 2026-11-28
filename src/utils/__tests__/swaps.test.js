import { sanitizeSwaps, swapBalances, settleWith, knownPeople } from '../swaps'

const sw = [
  { id: '1', day: '2026-11-02', person: 'Ana', direction: 'covered' },
  { id: '2', day: '2026-11-05', person: 'ana ', direction: 'covered' },
  { id: '3', day: '2026-11-07', person: 'Luis', direction: 'covered-me' },
  { id: '4', day: '2026-11-08', person: 'Ana', direction: 'covered-me' }
]

test('limpia datos no válidos', () => {
  expect(sanitizeSwaps([...sw, { id: 'x', day: 'mal', person: 'A', direction: 'covered' }, { id: 'y', day: '2026-01-01', person: ' ', direction: 'covered' }, null])).toHaveLength(4)
  expect(sanitizeSwaps('nada')).toEqual([])
})

test('saldo por persona, sin distinguir mayúsculas', () => {
  expect(swapBalances(sw)).toEqual([
    { person: 'Ana', owedToMe: 2, iOwe: 1, balance: 1 },
    { person: 'Luis', owedToMe: 0, iOwe: 1, balance: -1 }
  ])
})

test('saldar con una persona', () => {
  const after = settleWith(sw, 'ANA')
  expect(swapBalances(after)).toEqual([{ person: 'Luis', owedToMe: 0, iOwe: 1, balance: -1 }])
  expect(after.filter(s => s.settled)).toHaveLength(3)
})

test('nombres conocidos, los recientes primero', () => {
  expect(knownPeople(sw)).toEqual(['Ana', 'Luis'])
})
