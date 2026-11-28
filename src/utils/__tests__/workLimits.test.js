import { dayWarnings, yearLimits, workDays, workLimits } from '../workLimits'

const s = (d, h1, h2, extra = {}) => {
  const start = new Date(2026, 10, d, h1)
  const end = h2 > h1 ? new Date(2026, 10, d, h2) : new Date(2026, 10, d + 1, h2)
  return { start: start.toISOString(), end: end.toISOString(), ...extra }
}

test('un turno partido es una sola jornada', () => {
  const days = workDays([s(2, 9, 13), s(2, 16, 20)])
  expect(days).toHaveLength(1)
  expect(days[0].hours).toBe(8)
})

test('más de 9 horas en un día', () => {
  const w = dayWarnings({ entries: [s(2, 8, 19)] })
  expect(w).toEqual([expect.objectContaining({ type: 'daily', day: '2026-11-02', value: 11 })])
  expect(dayWarnings({ entries: [s(2, 8, 19)], settings: { workLimits: { maxDaily: 12 } } })).toEqual([])
})

test('menos de 12 horas de descanso entre jornadas, también con planificados', () => {
  const w = dayWarnings({ entries: [s(2, 22, 6)], planned: [s(3, 14, 22)] })
  expect(w).toEqual([expect.objectContaining({ type: 'rest', day: '2026-11-03', value: 8, planned: true })])
})

test('más de 6 días seguidos', () => {
  const entries = [2, 3, 4, 5, 6, 7, 8].map(d => s(d, 8, 14))
  const w = dayWarnings({ entries })
  expect(w).toEqual([expect.objectContaining({ type: 'streak', day: '2026-11-08', value: 7, from: '2026-11-02' })])
  expect(dayWarnings({ entries: entries.slice(0, 6) })).toEqual([])
})

test('solo avisa dentro del periodo y se puede apagar', () => {
  const entries = [s(2, 8, 19), s(20, 8, 19)]
  expect(dayWarnings({ entries, from: new Date(2026, 10, 10), to: new Date(2026, 10, 30) })).toHaveLength(1)
  expect(dayWarnings({ entries, settings: { workLimits: { enabled: false } } })).toEqual([])
  expect(workLimits({}).minRest).toBe(12)
})

test('media semanal y horas extra del año', () => {
  const entries = []
  for (let d = 2; d <= 6; d++) entries.push(s(d, 6, 16)) // 50 h esa semana
  const r = yearLimits(entries, 2026, {}, new Date(2026, 10, 8))
  expect(r.overtime).toBe(10)
  expect(r.weeks).toBe(1)
  expect(r.avgOver).toBe(true)
  expect(yearLimits([], 2026)).toBeNull()
})
