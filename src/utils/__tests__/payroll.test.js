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
