import { yearStats, change } from '../stats'

const job = { id: 'a', hourlyRate: 10, extraNightRate: 2 }
const shift = (y, m, d, h1, h2) => ({ id: `${y}${m}${d}${h1}`, jobId: 'a', start: new Date(y, m - 1, d, h1).toISOString(), end: new Date(y, m - 1, d, h2).toISOString() })

test('sin turnos no hay estadísticas', () => {
  expect(yearStats([], [job], [], 2026)).toBeNull()
})

test('mejor mes, €/hora y comparación con el año anterior', () => {
  const entries = [
    shift(2026, 1, 5, 8, 16), shift(2026, 3, 2, 8, 16), shift(2026, 3, 3, 8, 16),
    shift(2025, 1, 6, 8, 12), shift(2025, 3, 3, 8, 12)
  ]
  const s = yearStats(entries, [job], [], 2026, new Date(2026, 1, 15))
  expect(s.best).toEqual({ index: 2, net: 160, hours: 16 })
  expect(s.worst.index).toBe(0)
  expect(s.netPerHour).toBe(10)
  expect(s.grossPerHour).toBe(10)
  expect(s.topWeekday).toBe(0) // lunes
  expect(s.vsPrev.hours).toBe(200) // 24 h frente a 8 h
  // En lo que va de año (enero y febrero): 8 h frente a 4 h
  expect(s.ytd).toMatchObject({ months: 2, hours: 8, prevHours: 4, hoursChange: 100 })
})

test('cambio en %', () => {
  expect(change(110, 100)).toBe(10)
  expect(change(5, 0)).toBeNull()
})
