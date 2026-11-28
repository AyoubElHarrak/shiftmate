import { weekBars, monthBars, entriesBetween } from '../periods'
import { buildShift } from '../shifts'

const s = (day, from, to) => buildShift(day, { hours: from, minutes: 0 }, { hours: to, minutes: 0 })

test('weekBars: lunes a domingo, horas por día de inicio', () => {
  const bars = weekBars([s('2025-03-03', 8, 14), s('2025-03-03', 22, 6), s('2025-03-09', 10, 12)], new Date(2025, 2, 5))
  expect(bars.map(b => b.label)).toEqual(['L', 'M', 'X', 'J', 'V', 'S', 'D'])
  expect(bars.map(b => b.hours)).toEqual([14, 0, 0, 0, 0, 0, 2])
})

test('monthBars: semanas dentro del mes (marzo 2025 empieza en sábado)', () => {
  const bars = monthBars([s('2025-03-01', 8, 12), s('2025-03-31', 8, 16), s('2025-04-01', 8, 16)], new Date(2025, 2, 15))
  expect(bars.map(b => b.label)).toEqual(['1–2', '3–9', '10–16', '17–23', '24–30', '31–31'])
  expect(bars[0].hours).toBe(4)
  expect(bars[5].hours).toBe(8)
})

test('entriesBetween incluye el inicio y excluye el final', () => {
  const list = [s('2025-03-01', 0, 1), s('2025-03-08', 0, 1)]
  expect(entriesBetween(list, new Date(2025, 2, 1), new Date(2025, 2, 8))).toHaveLength(1)
})
