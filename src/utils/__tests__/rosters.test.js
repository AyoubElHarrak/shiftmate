import { generateRoster, rosterConfig, DEFAULT_TYPES, addToPattern, clampWeeks } from '../rosters'
import { parseISO, format } from 'date-fns'

const day = iso => format(parseISO(iso), 'yyyy-MM-dd')
const hm = iso => format(parseISO(iso), 'HH:mm')

test('repite la rotación día a día y se salta los libres', () => {
  const shifts = generateRoster({ pattern: 'MTNL'.split(''), types: DEFAULT_TYPES, startDay: '2026-12-01', weeks: 1, jobId: 'h' })
  // 7 días: M T N L M T N
  expect(shifts.map(s => s.rosterType)).toEqual(['M', 'T', 'N', 'M', 'T', 'N'])
  expect(day(shifts[0].start)).toBe('2026-12-01')
  expect(hm(shifts[0].start)).toBe('06:00')
  expect(day(shifts[3].start)).toBe('2026-12-05')
  // La noche termina al día siguiente
  expect(day(shifts[2].end)).toBe('2026-12-04')
  expect(hm(shifts[2].end)).toBe('06:00')
  expect(shifts.every(s => s.jobId === 'h')).toBe(true)
})

test('no planifica los días de vacaciones o baja', () => {
  const shifts = generateRoster({
    pattern: ['M'], types: DEFAULT_TYPES, startDay: '2026-12-01', weeks: 1,
    absences: { '2026-12-02': 'vacation', '2026-12-03': 'sick' }
  })
  expect(shifts).toHaveLength(5)
})

test('rosterConfig da valores por defecto y limpia datos raros', () => {
  const c = rosterConfig({})
  expect(c.pattern.join('')).toBe('MMTTNNLL')
  expect(c.weeks).toBe(4)
  const d = rosterConfig({ roster: { pattern: ['M', 'X', 'L'], weeks: 99, types: { M: { from: { hours: 7, minutes: 0 }, to: { hours: 15, minutes: 0 } }, T: 'mal' } } })
  expect(d.pattern).toEqual(['M', 'L'])
  expect(d.weeks).toBe(26)
  expect(d.types.M.from.hours).toBe(7)
  expect(d.types.T).toEqual(DEFAULT_TYPES.T)
  expect(clampWeeks(0)).toBe(1)
  expect(addToPattern(new Array(42).fill('M'), 'T')).toHaveLength(42)
})
