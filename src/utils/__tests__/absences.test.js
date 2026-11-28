import {
  daysInRange, isWorkingDay, markDays, clearDays, sanitizeAbsences,
  vacationBalance, vacationConfig, absencesInMonth, countVacationDays
} from '../absences'

test('daysInRange incluye ambos extremos y acepta el orden inverso', () => {
  expect(daysInRange('2025-07-30', '2025-08-02')).toEqual(['2025-07-30', '2025-07-31', '2025-08-01', '2025-08-02'])
  expect(daysInRange('2025-08-02', '2025-08-01')).toEqual(['2025-08-01', '2025-08-02'])
  expect(daysInRange('2025-08-01', '2025-08-01')).toEqual(['2025-08-01'])
})

test('laborables: ni fines de semana ni festivos', () => {
  expect(isWorkingDay('2025-08-01')).toBe(true)   // viernes
  expect(isWorkingDay('2025-08-02')).toBe(false)  // sábado
  expect(isWorkingDay('2025-08-15', ['2025-08-15'])).toBe(false) // festivo
})

test('marcar y quitar días no modifica el mapa original', () => {
  const a = { '2025-01-02': 'off' }
  const b = markDays(a, ['2025-01-03', '2025-01-02'], 'vacation')
  expect(a).toEqual({ '2025-01-02': 'off' })
  expect(b).toEqual({ '2025-01-02': 'vacation', '2025-01-03': 'vacation' })
  expect(clearDays(b, ['2025-01-02'])).toEqual({ '2025-01-03': 'vacation' })
})

test('sanitizeAbsences descarta fechas y tipos no válidos', () => {
  expect(sanitizeAbsences({ '2025-01-02': 'sick', 'x': 'off', '2025-01-03': 'fiesta' })).toEqual({ '2025-01-02': 'sick' })
  expect(sanitizeAbsences(null)).toEqual({})
  expect(sanitizeAbsences([1])).toEqual({})
})

test('saldo de vacaciones en laborables (por defecto 22)', () => {
  // Del lunes 4 al domingo 17 de agosto de 2025, con el 15 festivo
  const abs = markDays({}, daysInRange('2025-08-04', '2025-08-17'), 'vacation')
  abs['2024-12-30'] = 'vacation' // otro año: no cuenta
  abs['2025-08-18'] = 'sick'     // baja: no cuenta
  const b = vacationBalance(abs, 2025, {}, ['2025-08-15'])
  expect(b).toEqual({ year: 2025, allowance: 22, used: 9, remaining: 13, mode: 'working' })
})

test('saldo de vacaciones en naturales', () => {
  const abs = markDays({}, daysInRange('2025-08-04', '2025-08-17'), 'vacation')
  const b = vacationBalance(abs, 2025, { vacation: { allowance: 30, mode: 'natural' } })
  expect(b.used).toBe(14)
  expect(b.remaining).toBe(16)
})

test('configuración por defecto y valores raros', () => {
  expect(vacationConfig({})).toEqual({ allowance: 22, mode: 'working' })
  expect(vacationConfig({ vacation: { allowance: -3, mode: 'x' } })).toEqual({ allowance: 22, mode: 'working' })
  expect(vacationConfig({ vacation: { allowance: 0, mode: 'natural' } })).toEqual({ allowance: 0, mode: 'natural' })
})

test('ausencias de un mes por tipo', () => {
  const abs = { '2025-08-01': 'vacation', '2025-08-04': 'vacation', '2025-08-20': 'sick', '2025-09-01': 'off' }
  expect(absencesInMonth(abs, '2025-08')).toEqual({ vacation: 2, sick: 1, off: 0 })
  expect(countVacationDays(['2025-08-02', '2025-08-04'], 'working')).toBe(1)
})
