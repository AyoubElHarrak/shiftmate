import { calcExpense, workDaysPerMonth, addExpenseToConcepts, DEFAULT_DAYS } from '../expenses'
import { buildShift } from '../shifts'

const hm = h => ({ hours: h, minutes: 0 })
const shift = (day, jobId) => ({ id: day + jobId, jobId, ...buildShift(day, hm(8), hm(16)) })

describe('calcExpense', () => {
  test('kilometraje dentro del límite: todo exento', () => {
    expect(calcExpense('km', { km: '24', days: '20', rate: '0,26' })).toEqual({ total: 124.8, exempt: 124.8, taxable: 0, limit: 0.26 })
  })
  test('kilometraje por encima de 0,26 €/km: el exceso tributa', () => {
    const r = calcExpense('km', { km: 100, days: 10, rate: 0.3 })
    expect(r.total).toBe(300)
    expect(r.exempt).toBe(260)
    expect(r.taxable).toBe(40)
  })
  test('dietas: media y completa con sus límites', () => {
    expect(calcExpense('dieta', { kind: 'media', amount: 20, days: 5 })).toMatchObject({ total: 100, exempt: 100, taxable: 0 })
    const c = calcExpense('dieta', { kind: 'completa', amount: 60, days: 2 })
    expect(c).toMatchObject({ total: 120, exempt: 106.68, taxable: 13.32, limit: 53.34 })
  })
  test('parking, peajes y gastos: se devuelve lo pagado, sin IRPF', () => {
    expect(calcExpense('parking', { amount: '3,5', times: 4 })).toEqual({ total: 14, exempt: 14, taxable: 0 })
    expect(calcExpense('gasto', { amount: 12, times: 2 })).toEqual({ total: 24, exempt: 24, taxable: 0 })
  })
  test('valores vacíos o negativos cuentan como 0', () => {
    expect(calcExpense('km', { km: '', days: 'x', rate: -1 })).toMatchObject({ total: 0, exempt: 0, taxable: 0 })
    expect(calcExpense('gasto', {})).toEqual({ total: 0, exempt: 0, taxable: 0 })
  })
})

describe('workDaysPerMonth', () => {
  const jobs = [{ id: 'h' }, { id: 'b' }]
  const now = new Date(2026, 10, 28)
  test('sin turnos: 20 días', () => {
    expect(workDaysPerMonth([], jobs, 'h', now)).toBe(DEFAULT_DAYS)
  })
  test('media de días distintos de los últimos 3 meses con turnos del perfil', () => {
    const entries = [
      shift('2026-07-01', 'h'),                                                  // fuera (4º mes)
      shift('2026-09-01', 'h'), shift('2026-09-02', 'h'),                         // 2
      shift('2026-10-01', 'h'), shift('2026-10-02', 'h'), shift('2026-10-03', 'h'), shift('2026-10-04', 'h'), // 4
      shift('2026-11-01', 'h'), shift('2026-11-02', 'h'), shift('2026-11-03', 'h'), // 3
      shift('2026-11-04', 'b'), shift('2026-12-01', 'h')                          // otro perfil y futuro
    ]
    expect(workDaysPerMonth(entries, jobs, 'h', now)).toBe(3)
  })
})

test('addExpenseToConcepts separa lo exento y lo que tributa', () => {
  const values = { otherConcepts: [{ description: 'Transporte', amount: '50' }], earningsExtras: [] }
  const out = addExpenseToConcepts(values, { exempt: 260, taxable: 40 }, 'Kilometraje', 'Kilometraje (tributa)')
  expect(out.otherConcepts).toEqual([{ description: 'Transporte', amount: '50' }, { description: 'Kilometraje', amount: '260' }])
  expect(out.earningsExtras).toEqual([{ description: 'Kilometraje (tributa)', amount: '40' }])
  expect(values.otherConcepts).toHaveLength(1)
  expect(addExpenseToConcepts(values, { exempt: 0, taxable: 0 }, 'x', 'y')).toEqual(values)
})
