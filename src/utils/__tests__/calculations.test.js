import { splitShiftMinutes, calcSummary } from '../calculations'

// Construye un ISO a partir de hora local (Europe/Madrid en los tests).
const at = (y, m, d, h, min = 0) => new Date(y, m - 1, d, h, min).toISOString()

describe('splitShiftMinutes', () => {
  test('turno de día sin pluses', () => {
    expect(splitShiftMinutes(at(2025, 3, 3, 8), at(2025, 3, 3, 16))).toEqual({
      totalMins: 480, normalMins: 480, nightMins: 0, holidayMins: 0
    })
  })

  test('turno de tarde que entra en nocturnidad (18:00–23:30)', () => {
    const r = splitShiftMinutes(at(2025, 3, 3, 18), at(2025, 3, 3, 23, 30))
    expect(r).toMatchObject({ totalMins: 330, nightMins: 90, normalMins: 240 })
  })

  test('turno de noche que cruza medianoche (22:00–06:00)', () => {
    const r = splitShiftMinutes(at(2025, 3, 3, 22), at(2025, 3, 4, 6))
    expect(r).toMatchObject({ totalMins: 480, nightMins: 480, normalMins: 0 })
  })

  test('turno de madrugada (04:00–12:00)', () => {
    const r = splitShiftMinutes(at(2025, 3, 4, 4), at(2025, 3, 4, 12))
    expect(r).toMatchObject({ totalMins: 480, nightMins: 120, normalMins: 360 })
  })

  test('salida anterior a la entrada se entiende como día siguiente', () => {
    // Mismo día en la salida: 22:00 → 02:00 del mismo día = 4 h nocturnas
    const r = splitShiftMinutes(at(2025, 3, 3, 22), at(2025, 3, 3, 2))
    expect(r).toMatchObject({ totalMins: 240, nightMins: 240 })
  })

  test('festivo: solo cuentan las horas que caen dentro del día festivo', () => {
    // 31/12 20:00 → 01/01 04:00; festivo el 1 de enero
    const r = splitShiftMinutes(at(2024, 12, 31, 20), at(2025, 1, 1, 4), ['2025-01-01'])
    expect(r).toEqual({ totalMins: 480, normalMins: 120, nightMins: 360, holidayMins: 240 })
  })

  test('cambio de hora (30/03/2025): 22:00–06:00 son 7 horas reales', () => {
    const r = splitShiftMinutes(at(2025, 3, 29, 22), at(2025, 3, 30, 6))
    expect(r).toMatchObject({ totalMins: 420, nightMins: 420 })
  })
})

describe('calcSummary', () => {
  const config = { hourlyRate: 10, extraNightRate: 2, extraHolidayRate: 5 }

  test('suma base + plus nocturno + plus festivo', () => {
    const entries = [
      { start: at(2025, 3, 3, 8),  end: at(2025, 3, 3, 16) },  // 8 h normales
      { start: at(2025, 3, 3, 22), end: at(2025, 3, 4, 6) },   // 8 h nocturnas
      { start: at(2025, 5, 1, 8),  end: at(2025, 5, 1, 12) }   // 4 h festivas
    ]
    const r = calcSummary(entries, config, ['2025-05-01'])
    expect(r.hours).toEqual({ total: 20, normal: 8, night: 8, holiday: 4 })
    expect(r.pay).toEqual({ base: 200, night: 16, holiday: 20, total: 236 })
  })

  test('sin perfil configurado da 0 €', () => {
    const r = calcSummary([{ start: at(2025, 3, 3, 8), end: at(2025, 3, 3, 16) }])
    expect(r.hours.total).toBe(8)
    expect(r.pay.total).toBe(0)
  })

  test('ignora entradas incompletas y listas inválidas', () => {
    expect(calcSummary(null).hours.total).toBe(0)
    expect(calcSummary([{ start: at(2025, 3, 3, 8) }]).hours.total).toBe(0)
  })
})

describe('descansos no retribuidos', () => {
  const { paidShiftMinutes } = require('../calculations')

  test('se restan en proporción de cada tipo de hora', () => {
    // 20:00–04:00: 2 h normales + 6 h nocturnas; 60 min de descanso → 7 h
    const m = paidShiftMinutes({ start: at(2025, 3, 3, 20), end: at(2025, 3, 4, 4), breakMinutes: 60 }, [])
    expect(m.totalMins).toBe(420)
    expect(m.normalMins).toBe(105)
    expect(m.nightMins).toBe(315)
  })

  test('calcSummary paga solo el tiempo trabajado', () => {
    const r = calcSummary([{ start: at(2025, 3, 3, 8), end: at(2025, 3, 3, 16), breakMinutes: 30 }], { hourlyRate: 10 })
    expect(r.hours.total).toBe(7.5)
    expect(r.pay.total).toBe(75)
  })

  test('un descanso mayor que el turno deja 0, y negativo se ignora', () => {
    expect(paidShiftMinutes({ start: at(2025, 3, 3, 8), end: at(2025, 3, 3, 9), breakMinutes: 90 }).totalMins).toBe(0)
    expect(paidShiftMinutes({ start: at(2025, 3, 3, 8), end: at(2025, 3, 3, 9), breakMinutes: -5 }).totalMins).toBe(60)
  })
})
