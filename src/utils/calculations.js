// src/utils/calculations.js
//
// Cálculo de horas y salario de los fichajes.
//
// Cada fichaje se recorre por tramos (cortando en 00:00, 06:00 y 22:00) y
// cada tramo se clasifica según la hora y el día en que cae:
//   - nocturno: entre las 22:00 y las 06:00
//   - festivo:  el día del tramo está en la lista de festivos
// Un tramo puede ser nocturno y festivo a la vez, y entonces cobra ambos pluses.
//
// Salario:
//   base     = horas totales   × salario base (€/h)
//   nocturno = horas nocturnas × plus nocturnidad (€/h)
//   festivo  = horas festivas  × plus festivos (€/h)

import { parseISO, addDays, format } from 'date-fns'

export const NIGHT_START_HOUR = 22
export const NIGHT_END_HOUR   = 6

const toDate = value => (value instanceof Date ? value : parseISO(value))

// Devuelve [inicio, fin] como Date. Si la salida es anterior o igual a la
// entrada, se entiende que el turno termina al día siguiente.
export function normalizeShift(start, end) {
  const s = toDate(start)
  let e   = toDate(end)
  if (e <= s) e = addDays(e, 1)
  return [s, e]
}

// Siguiente corte (06:00, 22:00 o medianoche) estrictamente posterior a `d`.
function nextBoundary(d) {
  const y = d.getFullYear(), m = d.getMonth(), day = d.getDate()
  const candidates = [
    new Date(y, m, day, NIGHT_END_HOUR),
    new Date(y, m, day, NIGHT_START_HOUR),
    new Date(y, m, day + 1, 0)
  ]
  return candidates.find(c => c > d)
}

const isNightHour = h => h >= NIGHT_START_HOUR || h < NIGHT_END_HOUR

/**
 * Reparte los minutos de un fichaje.
 * normalMins son los minutos que no son ni nocturnos ni festivos.
 * @returns {{ totalMins: number, normalMins: number, nightMins: number, holidayMins: number }}
 */
export function splitShiftMinutes(start, end, holidays = []) {
  const holidaySet = new Set(Array.isArray(holidays) ? holidays : [])
  const [s, e] = normalizeShift(start, end)

  let totalMins = 0, normalMins = 0, nightMins = 0, holidayMins = 0
  let cursor = s
  while (cursor < e) {
    const boundary  = nextBoundary(cursor)
    const next      = boundary < e ? boundary : e
    const mins      = (next - cursor) / 60000
    const isNight   = isNightHour(cursor.getHours())
    const isHoliday = holidaySet.has(format(cursor, 'yyyy-MM-dd'))

    totalMins += mins
    if (isNight)   nightMins   += mins
    if (isHoliday) holidayMins += mins
    if (!isNight && !isHoliday) normalMins += mins

    cursor = next
  }
  return { totalMins, normalMins, nightMins, holidayMins }
}

/**
 * Minutos pagados de un turno: como splitShiftMinutes, pero restando el
 * descanso no retribuido (entry.breakMinutes) de forma proporcional entre
 * horas normales, nocturnas y festivas.
 */
export function paidShiftMinutes(entry, holidays = []) {
  const m = splitShiftMinutes(entry.start, entry.end, holidays)
  const brk = Math.min(Math.max(0, Number(entry.breakMinutes) || 0), m.totalMins)
  if (!brk || !m.totalMins) return m
  const f = (m.totalMins - brk) / m.totalMins
  return {
    totalMins:   m.totalMins - brk,
    normalMins:  m.normalMins * f,
    nightMins:   m.nightMins * f,
    holidayMins: m.holidayMins * f
  }
}

const round2 = n => Math.round(n * 100) / 100
const num    = v => {
  const n = parseFloat(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

/**
 * Resumen de horas y salario bruto de una lista de fichajes.
 * @param {Array<{start: string, end: string}>} entries
 * @param {{hourlyRate?: number, extraNightRate?: number, extraHolidayRate?: number}} config
 * @param {string[]} holidays fechas 'yyyy-MM-dd'
 */
export function calcSummary(entries = [], config = {}, holidays = []) {
  let total = 0, normal = 0, night = 0, holiday = 0
  for (const e of Array.isArray(entries) ? entries : []) {
    if (!e || !e.start || !e.end) continue
    const m = paidShiftMinutes(e, holidays)
    total   += m.totalMins
    normal  += m.normalMins
    night   += m.nightMins
    holiday += m.holidayMins
  }

  const hours = {
    total:   total / 60,
    normal:  normal / 60,
    night:   night / 60,
    holiday: holiday / 60
  }

  const payBase    = hours.total   * num(config.hourlyRate)
  const payNight   = hours.night   * num(config.extraNightRate)
  const payHoliday = hours.holiday * num(config.extraHolidayRate)

  return {
    hours: {
      total:   round2(hours.total),
      normal:  round2(hours.normal),
      night:   round2(hours.night),
      holiday: round2(hours.holiday)
    },
    pay: {
      base:    round2(payBase),
      night:   round2(payNight),
      holiday: round2(payHoliday),
      total:   round2(payBase + payNight + payHoliday)
    }
  }
}

