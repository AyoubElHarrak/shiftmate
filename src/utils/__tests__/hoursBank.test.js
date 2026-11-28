import { expectedHours, hoursBalance, hoursBank } from '../hoursBank'
import { buildShift } from '../shifts'

const job = { id: 'h', contractHours: 20 }
const shift = (day, from, to) => ({ ...buildShift(day, { hours: from, minutes: 0 }, { hours: to, minutes: 0 }), jobId: 'h' })

test('la jornada se reparte entre lunes y viernes', () => {
  // Semana del 30/11/2026 (lunes) al 6/12/2026
  expect(expectedHours(20, new Date(2026, 10, 30), new Date(2026, 11, 7))).toBe(20)
  // Sin festivos ni ausencias
  expect(expectedHours(20, new Date(2026, 10, 30), new Date(2026, 11, 7), {
    holidays: ['2026-12-01'], absences: { '2026-12-02': 'vacation', '2026-12-05': 'off' }
  })).toBe(12)
  expect(expectedHours(0, new Date(2026, 10, 30), new Date(2026, 11, 7))).toBe(0)
})

test('diferencia entre lo trabajado y lo que tocaba, sin contar el futuro', () => {
  const entries = [shift('2026-11-30', 8, 14), shift('2026-12-01', 8, 14), shift('2026-12-02', 8, 14), { ...shift('2026-12-02', 15, 18), jobId: 'otro' }]
  const now = new Date(2026, 11, 2, 20) // miércoles por la tarde
  const r = hoursBalance(entries, [job, { id: 'otro' }], job, new Date(2026, 10, 30), new Date(2026, 11, 7), { now })
  expect(r.expected).toBe(12) // lunes a miércoles
  expect(r.worked).toBe(18)
  expect(r.diff).toBe(6)
})

test('hoursBank solo incluye perfiles con jornada de contrato', () => {
  const rows = hoursBank([shift('2026-12-01', 8, 12)], [job, { id: 'x' }], {
    monthStart: new Date(2026, 11, 1), year: 2026, now: new Date(2026, 11, 1, 20)
  })
  expect(rows).toHaveLength(1)
  expect(rows[0].month).toEqual({ expected: 4, worked: 4, diff: 0 })
})

test('la bolsa del año empieza en el primer turno del perfil', () => {
  const rows = hoursBank([shift('2026-12-01', 8, 12), shift('2026-12-02', 8, 12)], [job], {
    monthStart: new Date(2026, 11, 1), year: 2026, now: new Date(2026, 11, 2, 20)
  })
  expect(rows[0].year).toEqual({ expected: 8, worked: 8, diff: 0 })
})
