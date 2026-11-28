import { calcSeverance, severanceDays, monthsWorked, pendingExtraPay, parseDay } from '../severance'

const d = (y, m, day) => new Date(y, m - 1, day)

test('meses trabajados: el mes empezado cuenta entero', () => {
  expect(monthsWorked(d(2024, 1, 1), d(2025, 1, 1))).toBe(12)
  expect(monthsWorked(d(2024, 1, 1), d(2025, 1, 15))).toBe(13)
  expect(monthsWorked(d(2024, 1, 1), d(2024, 1, 1))).toBe(0)
})

test('días de indemnización por motivo', () => {
  expect(severanceDays('improcedente', d(2020, 1, 1), d(2026, 1, 1)).days).toBe(198)
  expect(severanceDays('objetivo', d(2020, 1, 1), d(2026, 1, 1)).days).toBe(120)
  expect(severanceDays('temporal', d(2025, 1, 1), d(2026, 1, 1)).days).toBe(12)
  expect(severanceDays('voluntaria', d(2020, 1, 1), d(2026, 1, 1)).days).toBe(0)
  // topes
  expect(severanceDays('objetivo', d(1990, 1, 1), d(2026, 1, 1)).days).toBe(360)
  expect(severanceDays('improcedente', d(2012, 3, 1), d(2050, 3, 1)).days).toBe(720)
})

test('improcedente con antigüedad anterior a 2012: 45 días antes y 33 después', () => {
  const r = severanceDays('improcedente', d(2008, 2, 12), d(2014, 2, 12))
  expect(r.days).toBeCloseTo(45 * 4 + 33 * 2, 5)
  // más de 720 días antes de 2012: el tope es lo generado entonces (máx. 1260)
  expect(severanceDays('improcedente', d(1980, 2, 12), d(2026, 2, 12)).days).toBe(1260)
})

test('parte de la paga extra generada', () => {
  const pays = { count: 2, amount: 1200, months: [6, 12] }
  // del 30 de junio al 30 de septiembre: 92 de 184 días → la mitad
  expect(pendingExtraPay(pays, d(2020, 1, 1), d(2026, 9, 30))).toBeCloseTo(600, 0)
  expect(pendingExtraPay({ ...pays, prorated: true }, d(2020, 1, 1), d(2026, 9, 30))).toBe(0)
})

test('finiquito + indemnización', () => {
  const r = calcSeverance({
    start: d(2023, 1, 1), end: d(2026, 6, 15), reason: 'improcedente', annualGross: 21900,
    extraPays: { count: 2, amount: 1500, months: [6, 12] }, vacation: { allowance: 30, mode: 'natural', used: 5 }
  })
  expect(r.daily).toBe(60)
  expect(r.salaryDays).toBeCloseTo((21900 - 3000) / 12 / 30 * 15, 1)
  expect(r.vacationDays).toBeCloseTo(30 * 166 / 365 - 5, 1)
  expect(r.months).toBe(42)
  expect(r.severanceDays).toBeCloseTo(33 * 42 / 12, 5)
  expect(r.indemnizacion).toBeCloseTo(33 * 3.5 * 60, 1)
  expect(r.total).toBeCloseTo(r.finiquito + r.indemnizacion, 1)
  expect(calcSeverance({ start: d(2026, 1, 1), end: d(2025, 1, 1) })).toBeNull()
})

test('fechas dd/mm/aaaa', () => {
  expect(parseDay('15/06/2026')).toEqual(d(2026, 6, 15))
  expect(parseDay('31/02/2026')).toBeNull()
  expect(parseDay('2026-06-15')).toBeNull()
})
