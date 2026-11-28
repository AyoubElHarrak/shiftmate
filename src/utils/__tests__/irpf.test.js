import { withholdingRate, taxProfile, applyScale, workReduction, familyMinimum, annualGrossEstimate, applyAutoIrpf, compareWithholding } from '../irpf'
import { irpfTables } from '../../data/irpf'

const tb = irpfTables(2026)
const single = taxProfile({ taxProfile: { situation: 3, birthYear: 1990 } })

test('escala de retenciones por tramos', () => {
  expect(applyScale(12450, tb.scale)).toBeCloseTo(2365.5, 2)
  expect(applyScale(20200, tb.scale)).toBeCloseTo(2365.5 + 7750 * 0.24, 2)
  expect(applyScale(0, tb.scale)).toBe(0)
})

test('reducción por rendimientos del trabajo', () => {
  expect(workReduction(14000, tb)).toBe(7302)
  expect(workReduction(16000, tb)).toBeCloseTo(7302 - 1.75 * 1148, 2)
  expect(workReduction(18000, tb)).toBeCloseTo(2364.34 - 1.14 * (18000 - 17673.52), 2)
  expect(workReduction(25000, tb)).toBe(0)
})

test('por debajo del límite no se retiene', () => {
  const r = withholdingRate({ annualGross: 15000, profile: single, year: 2026 })
  expect(r.exempt).toBe(true)
  expect(r.rate).toBe(0)
})

test('soltero sin hijos, 30.000 € al año', () => {
  // SS 6,5 % = 1950; neto 28050; sin reducción art. 20; base 26050
  // cuota = escala(26050) − escala(5550) = 2365,5 + 1860 + 1755 − 1054,5 = 4926
  const r = withholdingRate({ annualGross: 30000, profile: single, year: 2026 })
  expect(r.base).toBe(26050)
  expect(r.minimum).toBe(5550)
  expect(r.quota).toBeCloseTo(4926, 0)
  expect(r.rate).toBeCloseTo(16.42, 2)
})

test('hijos bajan la retención; por entero cuentan el doble', () => {
  const kids = taxProfile({ taxProfile: { situation: 3, birthYear: 1990, children: [{ birthYear: 2018 }, { birthYear: 2025 }] } })
  expect(familyMinimum(kids, 2026, tb)).toBe(5550 + (2400 + 2700 + 2800) / 2)
  const full = { ...kids, childrenFull: true }
  expect(familyMinimum(full, 2026, tb)).toBe(5550 + 2400 + 2700 + 2800)
  const a = withholdingRate({ annualGross: 30000, profile: single, year: 2026 }).rate
  const b = withholdingRate({ annualGross: 30000, profile: kids, year: 2026 }).rate
  expect(b).toBeLessThan(a)
})

test('límite del 43 % en sueldos bajos, hipoteca y contrato temporal', () => {
  const r = withholdingRate({ annualGross: 17000, profile: single, year: 2026 })
  expect(r.quota).toBeLessThanOrEqual((17000 - 15876) * 0.43 + 0.01)
  const m = withholdingRate({ annualGross: 25000, profile: { ...single, mortgage: true }, year: 2026 })
  const n = withholdingRate({ annualGross: 25000, profile: single, year: 2026 })
  expect(m.rate).toBeCloseTo(n.rate - 2, 2)
  const tmp = withholdingRate({ annualGross: 16500, profile: { ...single, contract: 'temporal' }, year: 2026 })
  expect(tmp.rate).toBeGreaterThanOrEqual(2)
})

test('mayores de 65 y discapacidad', () => {
  const old = taxProfile({ taxProfile: { birthYear: 1950, disability: '65', assistance: true } })
  expect(familyMinimum(old, 2026, tb)).toBe(5550 + 1150 + 1400 + 9000 + 3000)
})

test('bruto anual previsto: manual, por turnos o por contrato', () => {
  const job = { id: 'a', hourlyRate: 10, contractHours: 40, extraPaysCount: 2, extraPayAmount: 1000 }
  const now = new Date(2026, 10, 15)
  expect(annualGrossEstimate([], { ...job, annualGross: 25000 }, [job], [], now)).toMatchObject({ amount: 25000, source: 'manual' })
  expect(annualGrossEstimate([], job, [job], [], now)).toMatchObject({ amount: 40 * 10 * 52 + 2000, source: 'contract' })
  const entries = [{ id: 'x', start: new Date(2026, 9, 5, 8).toISOString(), end: new Date(2026, 9, 5, 16).toISOString(), jobId: 'a' }]
  const r = annualGrossEstimate(entries, job, [job], [], now)
  expect(r.source).toBe('shifts')
  expect(r.amount).toBe(80 * 12 + 2000)
})

test('applyAutoIrpf solo cambia los perfiles en automático', () => {
  const jobs = [{ id: 'a', irpfMode: 'auto', hourlyRate: 15, contractHours: 40 }, { id: 'b', irpfReduction: 7 }]
  const out = applyAutoIrpf(jobs, { settings: {}, now: new Date(2026, 5, 1) })
  expect(out[1]).toBe(jobs[1])
  expect(out[0].irpfReduction).toBe(out[0].irpfAuto.rate)
  expect(out[0].irpfAuto.annualGross).toBe(31200)
  expect(applyAutoIrpf([jobs[1]])).toEqual([jobs[1]])
})

test('comparar con la nómina real', () => {
  expect(compareWithholding(10, 16, 30000)).toEqual({ status: 'low', diff: -6, yearly: 1800 })
  expect(compareWithholding(18, 16, 30000).status).toBe('high')
  expect(compareWithholding(16.5, 16, 30000).status).toBe('ok')
  expect(compareWithholding(null, 16, 30000)).toBeNull()
})

test('tablas 2026 comprobadas con el algoritmo oficial (sin cifras por revisar)', () => {
  expect(tb.review).toEqual([])
  expect(tb.exclusion).toEqual({ 1: [null, 17644, 18694], 2: [17197, 18130, 19262], 3: [15876, 16342, 16867] })
  expect(tb.tempMinRate).toBe(2)
})

test('más de dos descendientes: la base baja 600 €', () => {
  const children = [{ birthYear: 2010 }, { birthYear: 2012 }, { birthYear: 2014 }]
  const two = taxProfile({ taxProfile: { situation: 2, birthYear: 1985, children: children.slice(0, 2) } })
  const three = taxProfile({ taxProfile: { situation: 2, birthYear: 1985, children } })
  const a = withholdingRate({ annualGross: 40000, profile: two, year: 2026 })
  const b = withholdingRate({ annualGross: 40000, profile: three, year: 2026 })
  expect(a.base - b.base).toBeCloseTo(600, 2)
})

test('contrato temporal: mínimo del 2 %', () => {
  const temp = { ...single, contract: 'temporal' }
  const r = withholdingRate({ annualGross: 16200, profile: temp, year: 2026 })
  expect(r.exempt).toBe(false)
  expect(r.rate).toBeGreaterThanOrEqual(2)
})
