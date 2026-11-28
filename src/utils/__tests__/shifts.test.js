import { buildShift, shiftsOnDay, findOverlap, shiftHours, shiftLabel, jobForShift } from '../shifts'

const hm = (hours, minutes = 0) => ({ hours, minutes })

describe('buildShift', () => {
  test('turno en el mismo día', () => {
    const s = buildShift('2025-03-03', hm(8), hm(14, 30))
    expect(new Date(s.start)).toEqual(new Date(2025, 2, 3, 8))
    expect(new Date(s.end)).toEqual(new Date(2025, 2, 3, 14, 30))
  })

  test('si la salida es anterior, termina al día siguiente', () => {
    const s = buildShift('2025-03-31', hm(22), hm(6))
    expect(new Date(s.end)).toEqual(new Date(2025, 3, 1, 6))
  })
})

describe('shiftsOnDay', () => {
  test('devuelve los turnos que empiezan ese día, ordenados', () => {
    const a = { id: 'a', ...buildShift('2025-03-03', hm(17), hm(21)) }
    const b = { id: 'b', ...buildShift('2025-03-03', hm(8), hm(12)) }
    const c = { id: 'c', ...buildShift('2025-03-02', hm(22), hm(6)) } // empieza el día 2
    expect(shiftsOnDay([a, b, c], '2025-03-03').map(x => x.id)).toEqual(['b', 'a'])
  })
})

describe('findOverlap', () => {
  const morning = { id: 'm', ...buildShift('2025-03-03', hm(8), hm(12)) }

  test('detecta solapes', () => {
    const s = buildShift('2025-03-03', hm(11), hm(15))
    expect(findOverlap(s, [morning])).toBe(morning)
  })

  test('turnos seguidos no se solapan', () => {
    const s = buildShift('2025-03-03', hm(12), hm(16))
    expect(findOverlap(s, [morning])).toBeUndefined()
  })

  test('ignora el propio turno al editar', () => {
    expect(findOverlap({ ...morning }, [morning])).toBeUndefined()
  })

  test('detecta solape con un turno de noche del día anterior', () => {
    const night = { id: 'n', ...buildShift('2025-03-02', hm(22), hm(6)) }
    const s = buildShift('2025-03-03', hm(5), hm(9))
    expect(findOverlap(s, [night])).toBe(night)
  })
})

test('shiftHours y shiftLabel', () => {
  const s = buildShift('2025-03-03', hm(22), hm(6, 30))
  expect(shiftHours(s)).toBe(8.5)
  expect(shiftLabel(s)).toBe('22:00–06:30 (+1)')
})

test('jobForShift usa el perfil del turno o el primero', () => {
  const jobs = [{ id: '1' }, { id: '2' }]
  expect(jobForShift({ jobId: '2' }, jobs).id).toBe('2')
  expect(jobForShift({}, jobs).id).toBe('1')
  expect(jobForShift({ jobId: 'borrado' }, jobs).id).toBe('1')
  expect(jobForShift({}, [])).toBeUndefined()
})

describe('fichaje en tiempo real', () => {
  const { openShift, closeShift, elapsedLabel } = require('../shifts')

  test('abre redondeando al minuto y cierra con el perfil', () => {
    const active = openShift('h', new Date(2025, 2, 3, 7, 58, 41))
    expect(new Date(active.start)).toEqual(new Date(2025, 2, 3, 7, 58))
    const { shift } = closeShift(active, [], new Date(2025, 2, 3, 15, 2, 30))
    expect(new Date(shift.end)).toEqual(new Date(2025, 2, 3, 15, 2))
    expect(shift.jobId).toBe('h')
  })

  test('cruza medianoche', () => {
    const active = openShift(null, new Date(2025, 2, 3, 22, 0))
    const { shift } = closeShift(active, [], new Date(2025, 2, 4, 6, 0))
    expect(shiftHours(shift)).toBe(8)
  })

  test('menos de un minuto no se guarda', () => {
    const active = openShift('h', new Date(2025, 2, 3, 8, 0, 10))
    expect(closeShift(active, [], new Date(2025, 2, 3, 8, 0, 50)).error).toBe('too-short')
  })

  test('si se solapa con un turno ya guardado, no se guarda', () => {
    const existing = { id: 'x', ...buildShift('2025-03-03', hm(10), hm(12)) }
    const active = openShift('h', new Date(2025, 2, 3, 9, 0))
    const r = closeShift(active, [existing], new Date(2025, 2, 3, 11, 0))
    expect(r.error).toBe('overlap')
    expect(r.clash).toBe(existing)
  })

  test('elapsedLabel', () => {
    expect(elapsedLabel(new Date(2025, 2, 3, 8, 0).toISOString(), new Date(2025, 2, 3, 9, 5, 7))).toBe('1:05:07')
  })
})

test('frequentShifts: los más repetidos primero, mínimo 2 veces', () => {
  const { frequentShifts } = require('../shifts')
  const mk = (day, f, t, jobId) => ({ jobId, ...buildShift(day, hm(f), hm(t)) })
  const list = [
    mk('2025-03-03', 8, 15, 'h'), mk('2025-03-04', 8, 15, 'h'), mk('2025-03-05', 8, 15, 'h'),
    mk('2025-03-06', 22, 6, 'h'), mk('2025-03-07', 22, 6, 'h'),
    mk('2025-03-08', 18, 23, 'b'), mk('2025-03-09', 18, 23, 'b'),
    mk('2025-03-10', 10, 11, 'b') // solo una vez
  ]
  const r = frequentShifts(list)
  expect(r.map(g => [g.jobId, g.from.hours, g.to.hours, g.count])).toEqual([
    ['h', 8, 15, 3], ['b', 18, 23, 2], ['h', 22, 6, 2]
  ])
  expect(frequentShifts(list, 1)).toHaveLength(1)
  expect(frequentShifts([])).toEqual([])
})
