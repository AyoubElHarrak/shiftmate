import { clockReminder, reminderConfig } from '../reminders'

const p = (id, start, end) => ({ id, start: new Date(start).toISOString(), end: new Date(end).toISOString() })
const planned = [p('a', '2026-12-01T14:00:00', '2026-12-01T22:00:00'), p('b', '2026-12-02T14:00:00', '2026-12-02T22:00:00')]

test('avisa unos minutos antes de entrar y mientras no fiches', () => {
  expect(clockReminder({ planned, now: new Date('2026-12-01T13:40:00') })).toBeNull()
  const r = clockReminder({ planned, now: new Date('2026-12-01T13:52:00') })
  expect(r).toMatchObject({ type: 'clock-in', minutes: 8 })
  expect(r.shift.id).toBe('a')
  expect(clockReminder({ planned, now: new Date('2026-12-01T14:20:00') }).minutes).toBe(-20)
  expect(clockReminder({ planned, now: new Date('2026-12-01T13:52:00'), settings: { reminder: { minutesBefore: 5 } } })).toBeNull()
})

test('se puede descartar o apagar', () => {
  expect(clockReminder({ planned, now: new Date('2026-12-01T13:55:00'), dismissed: ['a'] })).toBeNull()
  expect(clockReminder({ planned, now: new Date('2026-12-01T13:55:00'), settings: { reminder: { enabled: false } } })).toBeNull()
  expect(reminderConfig({}).enabled).toBe(true)
})

test('con un fichaje en curso, avisa si el turno ya debía haber terminado', () => {
  const activeShift = { start: new Date('2026-12-01T14:02:00').toISOString() }
  expect(clockReminder({ planned, activeShift, now: new Date('2026-12-01T21:00:00') })).toBeNull()
  expect(clockReminder({ planned, activeShift, now: new Date('2026-12-01T22:03:00') })).toBeNull()
  expect(clockReminder({ planned, activeShift, now: new Date('2026-12-01T22:10:00') })).toMatchObject({ type: 'clock-out', minutes: 10 })
})
