import { calcJobPayroll, calcPayroll } from '../payroll'
import { buildShift } from '../shifts'

const hm = (hours, minutes = 0) => ({ hours, minutes })
const shift = (day, from, to, jobId) => ({ id: `${day}-${from}`, jobId, ...buildShift(day, hm(from), hm(to)) })

const hospital = {
  id: 'h',
  name: 'Hospital',
  hourlyRate: 10,
  extraNightRate: 2,
  extraHolidayRate: 5,
  irpfReduction: 15,
  socialSecurityReduction: 6.35,
  earningsExtras:  [{ description: 'Antigüedad', amount: '100' }],
  deductionExtras: [{ description: 'Sindicato', amount: '1' }],
  otherConcepts:   [{ description: 'Transporte', amount: '50' }]
}
const bar = { id: 'b', name: 'Bar', hourlyRate: '9,5' }

describe('calcJobPayroll', () => {
  const entries = [
    shift('2025-03-03', 8, 16, 'h'),  // 8 h normales → 80 €
    shift('2025-03-04', 22, 6, 'h')   // 8 h nocturnas → 80 + 16 €
  ]

  test('semana: sin importes mensuales fijos', () => {
    const r = calcJobPayroll(entries, hospital, [])
    expect(r.pay.total).toBe(176)
    expect(r.extras).toBe(0)
    expect(r.gross).toBe(176)
    // 15 + 6,35 + 1 = 22,35 % de 176
    expect(r.deductions).toEqual({ irpf: 26.4, ss: 11.18, other: 1.76, total: 39.34 })
    expect(r.nonTaxable).toBe(0)
    expect(r.net).toBe(136.66)
  })

  test('mes: suma conceptos extra al bruto y otros conceptos al neto', () => {
    const r = calcJobPayroll(entries, hospital, [], { includeMonthly: true })
    expect(r.extras).toBe(100)
    expect(r.gross).toBe(276)
    expect(r.deductions.total).toBe(61.69) // 22,35 % de 276
    expect(r.nonTaxable).toBe(50)
    expect(r.net).toBe(264.31)
  })

  test('perfil sin deducciones: neto = bruto; acepta coma decimal', () => {
    const r = calcJobPayroll([shift('2025-03-03', 8, 12, 'b')], bar, [])
    expect(r.gross).toBe(38)
    expect(r.net).toBe(38)
  })
})

describe('calcPayroll', () => {
  test('agrupa por perfil y suma totales', () => {
    const entries = [
      shift('2025-03-03', 8, 16, 'h'),
      shift('2025-03-03', 18, 22, 'b'),
      shift('2025-03-05', 18, 22) // sin perfil → primero (Hospital)
    ]
    const { byJob, total } = calcPayroll(entries, [hospital, bar], [])
    expect(byJob.map(r => [r.job.name, r.hours.total])).toEqual([['Hospital', 12], ['Bar', 4]])
    expect(total.hours.total).toBe(16)
    expect(total.gross).toBe(120 + 38)
  })

  test('en el mes solo aplica importes fijos a perfiles con turnos', () => {
    const { total } = calcPayroll([shift('2025-03-03', 18, 22, 'b')], [hospital, bar], [], { includeMonthly: true })
    expect(total.extras).toBe(0)
    expect(total.nonTaxable).toBe(0)
    expect(total.net).toBe(38)
  })

  test('sin perfiles: horas sí, importes a 0', () => {
    const { byJob, total } = calcPayroll([shift('2025-03-03', 8, 16)], [], [])
    expect(byJob[0].job).toBeNull()
    expect(total.hours.total).toBe(8)
    expect(total.net).toBe(0)
  })
})

describe('horas extra semanales', () => {
  const { overtimeHours } = require('../payroll')
  const job = { id: 'o', hourlyRate: 10, weeklyHoursLimit: 40, overtimeRate: 5 }
  // 6 días de 8 h (lunes a sábado) = 48 h → 8 h extra
  const week = ['2025-03-03', '2025-03-04', '2025-03-05', '2025-03-06', '2025-03-07', '2025-03-08']
    .map(d => shift(d, 8, 16, 'o'))

  test('cuenta las horas que pasan de la jornada en cada semana', () => {
    expect(overtimeHours(week, 40)).toBe(8)
    // la semana siguiente con 30 h no compensa la anterior
    const next = ['2025-03-10', '2025-03-11', '2025-03-12'].map(d => shift(d, 6, 16, 'o'))
    expect(overtimeHours([...week, ...next], 40)).toBe(8)
  })

  test('sin jornada configurada no hay horas extra', () => {
    expect(overtimeHours(week, '')).toBe(0)
  })

  test('se pagan con el plus además del salario base', () => {
    const r = calcJobPayroll(week, job, [])
    expect(r.hours.overtime).toBe(8)
    expect(r.pay.overtime).toBe(40)
    expect(r.pay.total).toBe(480 + 40)
    expect(r.gross).toBe(520)
  })

  test('los descansos cuentan para el límite', () => {
    const withBreaks = week.map(e => ({ ...e, breakMinutes: 60 })) // 6 × 7 h = 42 h
    expect(overtimeHours(withBreaks, 40)).toBe(2)
  })
})

test('calcYear: meses con sus importes fijos y total del año', () => {
  const { calcYear } = require('../payroll')
  const entries = [
    shift('2025-01-10', 8, 16, 'h'),
    shift('2025-03-03', 8, 16, 'h'),
    shift('2025-03-04', 8, 12, 'b'),
    shift('2024-12-31', 8, 16, 'h') // otro año
  ]
  const y = calcYear(entries, [hospital, bar], [], 2025)
  expect(y.months.map(m => m.label).join('')).toBe('EFMAMJJASOND')
  expect(y.months.map(m => m.hours)).toEqual([8, 0, 12, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  // Hospital: 80 € + 100 extra por mes con turnos (enero y marzo); Bar 38 €
  expect(y.total.gross).toBe(180 + 180 + 38)
  expect(y.total.hours.total).toBe(20)
  expect(y.total.net).toBe(y.months.reduce((s, m) => s + m.net, 0))
})

test('goalProgress', () => {
  const { goalProgress } = require('../payroll')
  const total = { net: 750, hours: { total: 60 } }
  expect(goalProgress({ type: 'hours', value: 120 }, total)).toEqual({ type: 'hours', current: 60, target: 120, ratio: 0.5, remaining: 60 })
  expect(goalProgress({ type: 'net', value: '1000' }, total)).toMatchObject({ current: 750, ratio: 0.75, remaining: 250 })
  expect(goalProgress({ type: 'net', value: 500 }, total)).toMatchObject({ ratio: 1, remaining: 0 })
  expect(goalProgress(null, total)).toBeNull()
  expect(goalProgress({ type: 'hours', value: 0 }, total)).toBeNull()
})

describe('pagas extra', () => {
  const { extraPayFor, calcPayroll: cp, calcYear: cy } = require('../payroll')
  const job = { id: 'p', hourlyRate: 10, extraPaysCount: 2, extraPayAmount: 1200, irpfReduction: 10 }
  const shift = (m) => ({ id: `s${m}`, start: new Date(2026, m - 1, 5, 8).toISOString(), end: new Date(2026, m - 1, 5, 16).toISOString(), jobId: 'p' })

  test('en su mes: junio y diciembre', () => {
    expect(extraPayFor(job, 6)).toBe(1200)
    expect(extraPayFor(job, 12)).toBe(1200)
    expect(extraPayFor(job, 7)).toBe(0)
    expect(extraPayFor({ ...job, extraPaysCount: 3 }, 3)).toBe(1200)
  })

  test('prorrateadas: la parte de cada mes', () => {
    expect(extraPayFor({ ...job, extraPaysMode: 'prorated' }, 7)).toBe(200)
  })

  test('se suman al bruto del mes y tributan', () => {
    const t = cp([shift(6)], [job], [], { includeMonthly: true }).total
    expect(t.extraPay).toBe(1200)
    expect(t.gross).toBe(1280)
    expect(t.deductions.irpf).toBe(128)
    // Sin includeMonthly (resumen semanal) no cuentan
    expect(cp([shift(6)], [job], []).total.extraPay).toBe(0)
  })

  test('el año suma las dos pagas', () => {
    const y = cy([shift(1), shift(6), shift(12)], [job], [], 2026)
    expect(y.total.extraPay).toBe(2400)
    expect(y.total.gross).toBe(240 + 2400)
  })
})

test('grossComposition reparte el bruto y calcula la parte de los pluses', () => {
  const { grossComposition } = require('../payroll')
  const c = grossComposition({ pay: { base: 800, night: 100, holiday: 50, overtime: 50 }, extras: 0, extraPay: 0 })
  expect(c.total).toBe(1000)
  expect(c.parts.map(p => p.key)).toEqual(['base', 'night', 'holiday', 'overtime'])
  expect(c.plusShare).toBeCloseTo(0.2)
  expect(grossComposition({}).parts).toEqual([])
})
