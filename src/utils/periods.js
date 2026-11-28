// src/utils/periods.js
//
// Agrupaciones de turnos por semana y mes para las gráficas del resumen.
// Cada turno cuenta en el día en que empieza.

import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  addDays,
  parseISO,
  isSameDay,
  startOfDay,
  format
} from 'date-fns'
import { shiftHours } from './shifts'

const startsWithin = (e, from, to) => {
  const d = parseISO(e.start)
  return d >= from && d < to
}

/** Turnos que empiezan en [from, to). */
export function entriesBetween(entries, from, to) {
  return (Array.isArray(entries) ? entries : []).filter(e => e?.start && startsWithin(e, from, to))
}

// Iniciales habituales en español (X = miércoles, para no repetir la M).
const DAY_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

/** Barras de lunes a domingo con las horas de cada día. */
export function weekBars(entries, weekStart) {
  const monday = startOfWeek(weekStart, { weekStartsOn: 1 })
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i)
    const hours = (entries || [])
      .filter(e => e?.start && isSameDay(parseISO(e.start), day))
      .reduce((s, e) => s + shiftHours(e), 0)
    return { label: DAY_LABELS[i], hours }
  })
}

/**
 * Barras por semanas (lunes–domingo) dentro del mes; la primera y la última
 * pueden ser parciales. Etiqueta: '1–2', '3–9'…
 */
export function monthBars(entries, monthDate) {
  const first = startOfMonth(monthDate)
  const last  = startOfDay(endOfMonth(monthDate))
  const bars  = []
  let from = first
  while (from <= last) {
    const sunday = addDays(startOfWeek(from, { weekStartsOn: 1 }), 6)
    const to     = sunday > last ? last : sunday
    const hours  = entriesBetween(entries, from, addDays(to, 1)).reduce((s, e) => s + shiftHours(e), 0)
    bars.push({ label: `${format(from, 'd')}–${format(to, 'd')}`, hours })
    from = addDays(to, 1)
  }
  return bars
}
