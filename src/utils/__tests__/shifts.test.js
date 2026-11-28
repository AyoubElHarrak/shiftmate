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
