import { buildBackup, parseBackup } from '../backup'

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)

const state = {
  entries: [{ id: 'a', start: '2025-03-03T07:00:00.000Z', end: '2025-03-03T15:00:00.000Z', jobId: 'h', note: 'x' }],
  jobs: [{ id: 'h', name: 'Hospital', hourlyRate: 10 }],
  settings: { region: 'ES-MD', customHolidays: [{ date: '2025-05-15', name: 'San Isidro' }], monthlyGoal: { type: 'hours', value: 120 } }
}

test('ida y vuelta conserva los datos', () => {
  const text = buildBackup(state, new Date('2025-03-10T10:00:00Z'))
  const r = parseBackup(text)
  expect(r.ok).toBe(true)
  expect(r.data.entries).toEqual(state.entries)
  expect(r.data.jobs).toEqual(state.jobs)
  expect(r.data.settings).toEqual(state.settings)
  expect(r.data.exportedAt).toBe('2025-03-10T10:00:00.000Z')
})

test('rechaza archivos que no son copias de ShiftMate', () => {
  expect(parseBackup('no es json').ok).toBe(false)
  expect(parseBackup('{"app":"otra"}').error).toMatch(/no es una copia de ShiftMate/)
  expect(parseBackup('{"app":"shiftmate","version":99,"entries":[],"jobs":[]}').error).toMatch(/versión más nueva/)
  expect(parseBackup('{"app":"shiftmate","version":1}').error).toMatch(/faltan/)
})

test('descarta registros mal formados y añade id a turnos antiguos', () => {
  const r = parseBackup(JSON.stringify({
    app: 'shiftmate', version: 1,
    entries: [
      { start: '2025-03-03T07:00:00.000Z', end: '2025-03-03T15:00:00.000Z' },
      { start: 'ayer', end: 'hoy' },
      'basura'
    ],
    jobs: [{ id: 'h', name: 'H' }, { name: 'sin id' }, null],
    settings: { region: 5, customHolidays: [{ date: '15/05/2025' }, { date: '2025-05-15' }] }
  }))
  expect(r.ok).toBe(true)
  expect(r.data.entries).toHaveLength(1)
  expect(r.data.entries[0].id).toEqual(expect.any(String))
  expect(r.data.jobs).toEqual([{ id: 'h', name: 'H' }])
  expect(r.data.settings).toEqual({ region: null, customHolidays: [{ date: '2025-05-15' }] })
})

test('la copia incluye las ausencias y el ajuste de vacaciones', () => {
  const full = { ...state, settings: { ...state.settings, vacation: { allowance: 30, mode: 'natural' } },
    absences: { '2025-08-04': 'vacation', '2025-08-05': 'nope' } }
  const r = parseBackup(buildBackup(full))
  expect(r.data.absences).toEqual({ '2025-08-04': 'vacation' })
  expect(r.data.settings.vacation).toEqual({ allowance: 30, mode: 'natural' })
})

test('una copia antigua sin ausencias sigue funcionando', () => {
  const r = parseBackup(buildBackup(state))
  expect(r.data.absences).toEqual({})
})

test('la copia incluye las nóminas reales', () => {
  const r = parseBackup(buildBackup({ ...state, payslips: { '2025-03': { h: { net: 900, gross: 1100 } } } }))
  expect(r.data.payslips).toEqual({ '2025-03': { h: { net: 900, gross: 1100 } } })
})

test('la copia incluye los turnos planificados', () => {
  const planned = [{ id: 'p1', start: '2026-12-01T07:00:00.000Z', end: '2026-12-01T15:00:00.000Z', jobId: 'h' }, { start: 'mal' }]
  const r = parseBackup(buildBackup({ entries: [], jobs: [], planned }))
  expect(r.data.planned).toEqual([planned[0]])
  expect(parseBackup(buildBackup({ entries: [], jobs: [] })).data.planned).toEqual([])
})

test('la copia conserva los datos para el IRPF', () => {
  const { buildBackup, parseBackup } = require('../backup')
  const r = parseBackup(buildBackup({ settings: { taxProfile: { situation: 2, children: [{ birthYear: 2020 }] } } }))
  expect(r.data.settings.taxProfile.situation).toBe(2)
})

test('el tema escala el texto y la copia guarda la accesibilidad', () => {
  const { scaleStyles } = require('../../theme')
  const { a11yConfig } = require('../a11y')
  expect(scaleStyles({ a: { fontSize: 10, lineHeight: 20, color: 'red' } }, 1.3)).toEqual({ a: { fontSize: 13, lineHeight: 26, color: 'red' } })
  expect(a11yConfig({ a11y: { textScale: 7 } })).toEqual({ textScale: 1, highContrast: false })
  const { buildBackup, parseBackup } = require('../backup')
  expect(parseBackup(buildBackup({ settings: { a11y: { textScale: 1.3, highContrast: true } } })).data.settings.a11y.highContrast).toBe(true)
})
