import { buildIcs, icsDate, icsText, foldLine, shiftsForIcs } from '../ics'

const jobs = [{ id: 'a', name: 'Hospital, planta 3' }]
const s = (id, d, h1, h2, extra = {}) => ({ id, jobId: 'a', start: new Date(Date.UTC(2026, 10, d, h1)).toISOString(), end: new Date(Date.UTC(2026, 10, d, h2)).toISOString(), ...extra })

test('fechas en UTC y textos escapados', () => {
  expect(icsDate(new Date(Date.UTC(2026, 10, 28, 8, 5)))).toBe('20261128T080500Z')
  expect(icsText('a,b;c\\d\ne')).toBe('a\\,b\;c\\\\d\\ne')
})

test('un evento por turno, con planificados como provisionales', () => {
  const ics = buildIcs([s('1', 2, 8, 16, { note: 'Cubro a Ana' }), s('2', 3, 22, 6, { planned: true })], jobs, { now: new Date(Date.UTC(2026, 10, 1)) })
  expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2)
  expect(ics).toContain('UID:1@shiftmate')
  expect(ics).toContain('DTSTART:20261102T080000Z')
  expect(ics).toContain('SUMMARY:Hospital\\, planta 3\r\n')
  expect(ics).toContain('DESCRIPTION:8 h\\nCubro a Ana')
  // Turno de noche: termina al día siguiente
  expect(ics).toContain('DTEND:20261104T060000Z')
  expect(ics).toContain('SUMMARY:Hospital\\, planta 3 (planificado)')
  expect(ics).toContain('STATUS:TENTATIVE')
  expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
})

test('líneas largas cortadas a 75 octetos', () => {
  const line = 'DESCRIPTION:' + 'ñ'.repeat(80)
  const folded = foldLine(line).split('\r\n')
  expect(folded.length).toBeGreaterThan(1)
  folded.forEach(l => expect(Buffer.byteLength(l)).toBeLessThanOrEqual(75))
  expect(folded.map((l, i) => (i ? l.slice(1) : l)).join('')).toBe(line)
})

test('rangos: mes, próximos 3 meses o todo', () => {
  const entries = [s('1', 2, 8, 16), { ...s('2', 2, 8, 16), start: new Date(2027, 5, 1, 8).toISOString(), end: new Date(2027, 5, 1, 16).toISOString() }]
  const planned = [s('p', 29, 8, 16)]
  const now = new Date(2026, 10, 15)
  expect(shiftsForIcs({ entries, planned, range: 'month', month: new Date(2026, 10, 1) }).map(x => x.id)).toEqual(['1', 'p'])
  expect(shiftsForIcs({ entries, planned, range: 'next', now }).map(x => x.id)).toEqual(['p'])
  expect(shiftsForIcs({ entries, planned, range: 'all', includePlanned: false }).map(x => x.id)).toEqual(['1', '2'])
})
