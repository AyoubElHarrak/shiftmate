import { weekText } from '../shareWeek'
import { setLanguage } from '../../i18n'

afterEach(() => setLanguage('es'))

const iso = (d, h, m = 0) => new Date(2026, 10, d, h, m).toISOString()

test('lista la semana de lunes a domingo con turnos, planificados y ausencias', () => {
  setLanguage('es')
  const jobs = [{ id: 'a', name: 'Hospital' }, { id: 'b', name: 'Bar' }]
  const text = weekText('2026-11-26', {
    jobs,
    entries: [{ id: '1', start: iso(23, 8), end: iso(23, 15), jobId: 'a' }],
    planned: [
      { id: '2', start: iso(25, 22), end: iso(26, 6), jobId: 'a' },
      { id: '3', start: iso(25, 9), end: iso(25, 13), jobId: 'b' }
    ],
    absences: { '2026-11-27': 'vacation' }
  })
  const lines = text.split('\n')
  expect(lines[0]).toBe('Mis turnos del 23 nov al 29 nov')
  expect(lines[2]).toBe('Lun 23: 08:00–15:00 (Hospital)')
  expect(lines[3]).toBe('Mar 24: Libre')
  expect(lines[4]).toBe('Mié 25: 09:00–13:00 (Bar), 22:00–06:00 (Hospital)')
  expect(lines[6]).toBe('Vie 27: Vacaciones')
  expect(lines[8]).toBe('Dom 29: Libre')
  expect(text).not.toMatch(/€/)
})

test('con un solo perfil no repite el nombre, y se traduce', () => {
  setLanguage('en')
  const text = weekText(new Date(2026, 10, 23), {
    jobs: [{ id: 'a', name: 'Hospital' }],
    entries: [{ id: '1', start: iso(23, 8), end: iso(23, 15), jobId: 'a' }]
  })
  expect(text).toContain('Mon 23: 08:00–15:00\n')
  expect(text).toContain('Tue 24: Off')
})
