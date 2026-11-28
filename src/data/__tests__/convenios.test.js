import { CONVENIOS, findConvenio, jobFromConvenio } from '../convenios'
import { calcJobPayroll } from '../../utils/payroll'
import en from '../../i18n/en'
import ca from '../../i18n/ca'

test('cada convenio tiene fuente, estado válido y año si trae cifras', () => {
  const ids = new Set()
  for (const c of CONVENIOS) {
    expect(ids.has(c.id)).toBe(false)
    ids.add(c.id)
    expect(['oficial', 'revisar', 'plantilla']).toContain(c.status)
    expect(c.source).toBeTruthy()
    expect(c.sourceUrl).toMatch(/^https:\/\//)
    if (c.status !== 'plantilla') {
      expect(c.year).toBeGreaterThanOrEqual(2026)
      expect(c.values.hourlyRate).toBeGreaterThan(0)
    }
  }
})

test('los textos del catálogo están traducidos', () => {
  const texts = ['Cifras oficiales {year}', 'Cifras aproximadas {year}, por revisar', 'Sin cifras: pon las de tu nómina']
  texts.push(...CONVENIOS.flatMap(c => [c.name, c.sector, c.scope, c.source, c.notes,
    ...(c.values.otherConcepts || []).map(o => o.description)]))
  expect(texts.filter(Boolean).filter(k => !en[k] || !ca[k])).toEqual([])
})

test('SMI 2026: 1.221 € × 14 pagas ≈ 8,02 €/h con 1.826 h al año', () => {
  const smi = findConvenio('smi-2026')
  const annual = smi.values.extraPayAmount * 14
  expect(annual).toBe(17094)
  expect(smi.values.hourlyRate).toBeCloseTo(1221 * 12 / 1826, 2)
})

test('jobFromConvenio crea un perfil completo con sus pluses', () => {
  const job = jobFromConvenio(findConvenio('seguridad-privada-2026'), { id: 'j1', name: 'Seguridad' })
  expect(job).toMatchObject({ id: 'j1', name: 'Seguridad', hourlyRate: 7.98, extraNightRate: 1.26,
    extraPaysCount: 3, convenioId: 'seguridad-privada-2026', irpfReduction: 0 })
  expect(job.otherConcepts).toHaveLength(2)
  const tpl = jobFromConvenio(findConvenio('hosteleria'))
  expect(tpl.hourlyRate).toBe(0)
  expect(tpl.name).toBe('Hostelería')
})

test('un mes normal a jornada completa con el SMI da unos 1.221 € brutos', () => {
  const job = jobFromConvenio(findConvenio('smi-2026'))
  // 19 días de 8 h en un mes sin pagas (febrero) = 152 h
  const entries = Array.from({ length: 19 }, (_, i) => ({
    start: new Date(2026, 1, i + 2, 8).toISOString(), end: new Date(2026, 1, i + 2, 16).toISOString()
  }))
  const r = calcJobPayroll(entries, job, [], { includeMonthly: true, month: 2 })
  expect(r.gross).toBeGreaterThan(1200)
  expect(r.gross).toBeLessThan(1240)
})

test('el buscador ignora tildes y mayúsculas, y busca por profesión', () => {
  const { searchConvenios } = require('../convenios')
  const ids = q => searchConvenios(q).map(c => c.id)
  expect(ids('')).toHaveLength(CONVENIOS.length)
  expect(ids('HOSTELERIA')).toEqual(['hosteleria'])
  expect(ids('camarero')).toEqual(['hosteleria'])
  expect(ids('vigilante')).toEqual(['seguridad-privada-2026'])
  expect(ids('  sanidad   privada ')).toEqual(['sanidad-privada'])
  expect(ids('teleoperación')).toEqual(['contact-center'])
  expect(ids('astronauta')).toEqual([])
  // También con el nombre traducido
  expect(searchConvenios('retail', s => (s === 'Comercio' ? 'Retail' : s)).map(c => c.id)).toContain('comercio')
})
