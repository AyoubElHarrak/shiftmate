import { sanitizePlanned, withoutOverlapping, addPlannedShifts, pastPlanned, confirmPlanned, forecastPeriod } from '../planned'
import { buildShift } from '../shifts'

const job = { id: 'j1', hourlyRate: 10 }
const shift = (day, from, to, extra = {}) => ({ ...buildShift(day, { hours: from, minutes: 0 }, { hours: to, minutes: 0 }), jobId: 'j1', ...extra })
let n = 0
const makeId = () => `p${++n}`

test('sanitizePlanned descarta lo que no es un turno', () => {
  expect(sanitizePlanned([shift('2026-12-01', 8, 16), { start: 'x', end: 'y' }, null, 3])).toHaveLength(1)
  expect(sanitizePlanned('no')).toEqual([])
})

test('addPlannedShifts salta los que chocan con trabajados o con otros planificados', () => {
  const entries = [shift('2026-12-01', 8, 12, { id: 'e1' })]
  const r = addPlannedShifts([], [shift('2026-12-01', 10, 14), shift('2026-12-02', 8, 16), shift('2026-12-02', 15, 18)], entries, makeId)
  expect(r.added).toBe(1)
  expect(r.skipped).toBe(2)
  expect(r.planned[0].id).toMatch(/^p/)
})

test('un turno trabajado quita los planificados con los que se solapa', () => {
  const planned = [shift('2026-12-01', 8, 16, { id: 'a' }), shift('2026-12-02', 8, 16, { id: 'b' })]
  expect(withoutOverlapping(planned, shift('2026-12-01', 9, 17)).map(p => p.id)).toEqual(['b'])
})

test('pastPlanned y confirmPlanned pasan los turnos ya hechos a trabajados', () => {
  const planned = [shift('2026-12-01', 8, 16, { id: 'a' }), shift('2026-12-03', 8, 16, { id: 'b' }), shift('2026-12-04', 8, 16, { id: 'c' })]
  const now = new Date(2026, 11, 3, 18)
  expect(pastPlanned(planned, now).map(p => p.id)).toEqual(['a', 'b'])

  const entries = [shift('2026-12-03', 9, 10, { id: 'x' })] // ya fichado ese día
  const r = confirmPlanned(entries, planned, ['a', 'b'])
  expect(r.confirmed).toBe(1)
  expect(r.entries.map(e => e.id)).toEqual(['x', 'a'])
  expect(r.planned.map(p => p.id)).toEqual(['c'])
})

test('forecastPeriod suma lo trabajado y lo planificado del mes', () => {
  const entries = [shift('2026-12-01', 8, 16, { id: 'e1' })]
  const planned = [
    shift('2026-12-02', 8, 16, { id: 'a' }),
    shift('2026-12-01', 10, 12, { id: 'b' }), // se solapa con lo trabajado: no cuenta
    shift('2027-01-02', 8, 16, { id: 'c' })   // otro mes
  ]
  const f = forecastPeriod(entries, planned, [job], [], new Date(2026, 11, 1), new Date(2027, 0, 1))
  expect(f.worked.hours.total).toBe(8)
  expect(f.forecast.hours.total).toBe(16)
  expect(f.forecast.gross).toBe(160)
  expect(f.plannedCount).toBe(1)
  expect(f.plannedHours).toBe(8)
})
