import { simulatePayroll, raisedJob, simulatedShifts } from '../simulator'

const job = { id: 'a', hourlyRate: 10, extraNightRate: 2, extraHolidayRate: 5, irpfReduction: 10, socialSecurityReduction: 6.5, otherConcepts: [{ description: 'Dietas', amount: '50' }] }
const shift = { start: new Date(2026, 10, 2, 8).toISOString(), end: new Date(2026, 10, 2, 16).toISOString() }

test('sin cambios, el antes y el después coinciden', () => {
  const r = simulatePayroll([shift], job, [], {}, { includeMonthly: true, month: 11 })
  expect(r.after.net).toBe(r.before.net)
  expect(r.diff.net).toBe(0)
})

test('3 noches más de 8 h suman base y nocturnidad, y descuentan IRPF y SS', () => {
  const r = simulatePayroll([shift], job, [], { extraShifts: 3, shiftHours: 8, night: true }, { includeMonthly: true, month: 11 })
  // 24 h × 10 € + noche: 22–06 son 8 h nocturnas × 2 € × 3
  expect(r.diff.gross).toBe(240 + 48)
  expect(r.diff.hours).toBe(24)
  expect(r.diff.net).toBeCloseTo(288 * (1 - 0.165), 2)
})

test('turnos en festivo cobran el plus de festivos', () => {
  const r = simulatePayroll([], job, [], { extraShifts: 1, shiftHours: 8, holiday: true }, { includeMonthly: true, month: 11 })
  expect(r.diff.gross).toBe(80 + 40)
})

test('una subida del 5 % sube el sueldo pero no los otros conceptos', () => {
  const r = simulatePayroll([shift], job, [], { raisePct: 5 }, { includeMonthly: true, month: 11 })
  expect(r.diff.gross).toBe(4)
  expect(r.after.net).toBeCloseTo(84 * 0.835 + 50, 2)
  expect(raisedJob(job, 0)).toBe(job)
})

test('límites de los turnos simulados', () => {
  expect(simulatedShifts(0, 8)).toEqual([])
  expect(simulatedShifts(100, 8)).toHaveLength(62)
  expect(simulatedShifts(2, 30).length).toBe(2)
})
