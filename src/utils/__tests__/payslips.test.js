import { comparePay, monthComparison, yearComparison, sanitizePayslips, setPayslip, tolerance } from '../payslips'
import { calcPayroll } from '../payroll'

const jobs = [
  { id: 'h', name: 'Hospital', hourlyRate: 10, irpfReduction: 10, socialSecurityReduction: 5 },
  { id: 'b', name: 'Bar', hourlyRate: 8 }
]
const shift = (day, jobId) => ({
  id: `${day}-${jobId}`, jobId,
  start: new Date(`${day}T08:00:00`).toISOString(),
  end: new Date(`${day}T16:00:00`).toISOString()
})

test('margen: 1 € o el 1 %', () => {
  expect(tolerance(50)).toBe(1)
  expect(tolerance(1500)).toBe(15)
})

test('coincide dentro del margen', () => {
  const c = comparePay({ gross: 1000, net: 850 }, { net: 851 })
  expect(c.status).toBe('match')
  expect(c.net.diff).toBe(1)
  expect(c.cause).toBeNull()
})

test('cobra de menos y la causa está en las deducciones', () => {
  const c = comparePay({ gross: 1000, net: 850 }, { net: 800, gross: 1000 })
  expect(c.status).toBe('less')
  expect(c.net.diff).toBe(-50)
  expect(c.cause).toBe('deductions')
})

test('cobra de más y la causa está en el bruto', () => {
  const c = comparePay({ gross: 1000, net: 850 }, { net: 935, gross: 1100 })
  expect(c.status).toBe('more')
  expect(c.cause).toBe('gross')
  expect(c.gross.diff).toBe(100)
})

test('filas del mes: perfiles con turnos y perfiles solo con nómina', () => {
  const { byJob } = calcPayroll([shift('2025-03-03', 'h')], jobs, [], { includeMonthly: true })
  const rows = monthComparison(byJob, jobs, { h: { net: 68 }, b: { net: 100 } })
  expect(rows.map(r => r.id)).toEqual(['h', 'b'])
  expect(rows[0].estimated.net).toBe(68) // 80 − 10 % − 5 %
  expect(rows[0].comparison.status).toBe('match')
  expect(rows[1].estimated.net).toBe(0)
  expect(rows[1].comparison.status).toBe('more')
  expect(monthComparison(byJob, jobs, {}, 'b')).toEqual([])
})

test('año: solo cuentan los meses con nómina apuntada', () => {
  const entries = [shift('2025-03-03', 'h'), shift('2025-04-07', 'h'), shift('2025-04-08', 'b')]
  const payslips = { '2025-03': { h: { net: 60 } }, '2024-03': { h: { net: 999 } } }
  expect(yearComparison(entries, jobs, [], 2025, payslips)).toEqual({ months: 1, estimated: 68, real: 60, diff: -8 })
  expect(yearComparison(entries, jobs, [], 2025, payslips, 'b')).toEqual({ months: 0, estimated: 0, real: 0, diff: 0 })
})

test('guardar y borrar nóminas', () => {
  let p = setPayslip({}, '2025-03', 'h', { net: 900 })
  p = setPayslip(p, '2025-03', 'b', { net: 100, gross: 120 })
  expect(p).toEqual({ '2025-03': { h: { net: 900 }, b: { net: 100, gross: 120 } } })
  p = setPayslip(p, '2025-03', 'h', null)
  p = setPayslip(p, '2025-03', 'b', null)
  expect(p).toEqual({})
})

test('sanitizePayslips descarta datos raros', () => {
  expect(sanitizePayslips({
    '2025-03': { h: { net: '900,5', gross: 'x' }, b: { net: -1 }, c: null },
    'marzo': { h: { net: 1 } }
  })).toEqual({ '2025-03': { h: { net: 900.5 } } })
  expect(sanitizePayslips('x')).toEqual({})
})

test('guarda el % de IRPF de la nómina si es válido', () => {
  const { sanitizePayslips } = require('../payslips')
  expect(sanitizePayslips({ '2026-11': { a: { net: 1000, irpf: '12,5' }, b: { net: 900, irpf: 150 } } }))
    .toEqual({ '2026-11': { a: { net: 1000, irpf: 12.5 }, b: { net: 900 } } })
})
