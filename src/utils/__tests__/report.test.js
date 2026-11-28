import { buildMonthReport, reportHtml } from '../report'
import { renderReportPdf } from '../reportPdf'

const jobs = [
  { id: 'h', name: 'Hospital', hourlyRate: 10, extraNightRate: 2, irpfReduction: 10, socialSecurityReduction: 5 },
  { id: 'b', name: 'Bar <Pepe>', hourlyRate: 8 }
]
const shift = (day, from, to, jobId) => ({
  id: `${day}-${jobId}`, jobId,
  start: new Date(`${day}T${from}:00`).toISOString(),
  end: new Date(`${day}T${to}:00`).toISOString()
})
const entries = [
  shift('2025-03-04', '22:00', '23:59', 'h'),
  shift('2025-03-03', '08:00', '16:00', 'h'),
  shift('2025-03-05', '10:00', '14:00', 'b')
]
const base = {
  entries, jobs, holidays: [], monthStart: new Date(2025, 2, 1),
  absences: { '2025-03-10': 'vacation', '2025-03-11': 'vacation', '2025-03-20': 'sick', '2025-04-01': 'vacation' },
  payslips: { '2025-03': { h: { net: 80, gross: 100 } } },
  vacation: { year: 2025, allowance: 22, used: 3, remaining: 19, mode: 'working' },
  now: new Date(2025, 3, 2, 9, 30)
}

test('informe de todos los trabajos', () => {
  const r = buildMonthReport(base)
  expect(r.fileName).toBe('shiftmate-mes-202503.pdf')
  expect(r.title).toBe('Resumen de marzo 2025')
  expect(r.subtitle).toBe('Todos los trabajos')
  expect(r.generated).toBe('Generado con ShiftMate el 02/04/2025 09:30')
  expect(r.shifts.columns).toContain('Trabajo')
  // Ordenados por fecha
  expect(r.shifts.rows.map(row => row[0])).toEqual(['Lun 03/03', 'Mar 04/03', 'Mié 05/03'])
  expect(r.shifts.rows[0]).toEqual(['Lun 03/03', 'Hospital', '08:00-16:00', '8,00', '0,00', '0,00', '80,00 €'])
  expect(r.kpis.map(k => k.value)).toEqual(['13,98 h', '3', '135,80 €', '120,23 €'])
  expect(r.payslip.map(p => p.label)).toEqual(['Hospital: Neto cobrado', 'Hospital: Bruto cobrado', 'Hospital: Diferencia'])
  expect(r.payslip[2]).toMatchObject({ alert: true })
  expect(r.absences).toEqual([
    { label: 'Vacaciones', value: '2 días (10, 11)' },
    { label: 'Baja', value: '1 día (20)' },
    { label: 'Vacaciones 2025', value: '3 de 22 usadas, quedan 19' }
  ])
})

test('informe de un solo perfil sin columna de trabajo', () => {
  const r = buildMonthReport({ ...base, entries: entries.filter(e => e.jobId === 'b'), jobId: 'b' })
  expect(r.subtitle).toBe('Bar <Pepe>')
  expect(r.shifts.columns).not.toContain('Trabajo')
  expect(r.payslip).toBeNull()
  expect(r.kpis[3].value).toBe('32,00 €')
})

test('miles con punto', () => {
  const big = [{ id: 'x', jobId: 'h', start: new Date(2025, 2, 3, 0, 0).toISOString(), end: new Date(2025, 2, 3, 23, 0).toISOString() }]
  const r = buildMonthReport({ ...base, entries: big, jobs: [{ id: 'h', name: 'H', hourlyRate: 100 }], payslips: {} })
  expect(r.kpis[2].value).toBe('2.300,00 €')
})

test('el HTML escapa los textos del usuario', () => {
  const html = reportHtml(buildMonthReport(base))
  expect(html).toContain('Bar &lt;Pepe&gt;')
  expect(html).not.toContain('<Pepe>')
  expect(html).toContain('Nómina real')
})

test('el PDF de la web se genera', () => {
  const doc = renderReportPdf(buildMonthReport(base))
  const out = doc.output()
  expect(out.startsWith('%PDF-')).toBe(true)
  expect(doc.getNumberOfPages()).toBe(1)
})

test('muchos turnos ocupan varias páginas', () => {
  const many = Array.from({ length: 31 }, (_, d) => [
    shift(`2025-03-${String(d + 1).padStart(2, '0')}`, '06:00', '10:00', 'h'),
    shift(`2025-03-${String(d + 1).padStart(2, '0')}`, '12:00', '20:00', 'b')
  ]).flat()
  const doc = renderReportPdf(buildMonthReport({ ...base, entries: many }))
  expect(doc.getNumberOfPages()).toBeGreaterThan(1)
})
