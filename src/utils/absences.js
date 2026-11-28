// src/utils/absences.js
//
// Ausencias marcadas en el calendario: vacaciones, bajas y días libres.
// Se guardan como un mapa { 'yyyy-MM-dd': tipo }, un tipo por día.
//
// Saldo de vacaciones: días de vacaciones al año (ajustable) menos los días
// de vacaciones marcados en ese año. Se pueden contar como días laborables
// (no cuentan sábados, domingos ni festivos, lo habitual: 22 al año) o como
// días naturales (cuentan todos, lo habitual: 30 al año).

import { addDays, format, parseISO } from 'date-fns'

export const ABSENCE_TYPES = {
  vacation: { label: 'Vacaciones', icon: 'beach',            color: '#16A34A' },
  sick:     { label: 'Baja',       icon: 'medical-bag',      color: '#D97706' },
  off:      { label: 'Día libre',  icon: 'coffee-outline',   color: '#64748B' }
}
export const ABSENCE_KEYS = Object.keys(ABSENCE_TYPES)

export const DEFAULT_VACATION = { allowance: 22, mode: 'working' }

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

/** Ajustes de vacaciones con valores por defecto. */
export function vacationConfig(settings = {}) {
  const v = settings?.vacation || {}
  const allowance = Number(v.allowance)
  return {
    allowance: Number.isFinite(allowance) && allowance >= 0 ? allowance : DEFAULT_VACATION.allowance,
    mode: v.mode === 'natural' ? 'natural' : 'working'
  }
}

/** Días 'yyyy-MM-dd' de `from` a `to`, ambos incluidos (en cualquier orden). */
export function daysInRange(from, to) {
  let a = parseISO(from), b = parseISO(to)
  if (b < a) [a, b] = [b, a]
  const out = []
  for (let d = a; d <= b && out.length < 366; d = addDays(d, 1)) out.push(format(d, 'yyyy-MM-dd'))
  return out
}

/** Laborable: de lunes a viernes y no festivo. */
export function isWorkingDay(day, holidays = []) {
  const wd = parseISO(day).getDay()
  return wd !== 0 && wd !== 6 && !holidays.includes(day)
}

/** Marca (o cambia) el tipo de varios días. Devuelve un mapa nuevo. */
export function markDays(absences, days, type) {
  const next = { ...(absences || {}) }
  days.forEach(d => { next[d] = type })
  return next
}

/** Quita la marca de varios días. Devuelve un mapa nuevo. */
export function clearDays(absences, days) {
  const next = { ...(absences || {}) }
  days.forEach(d => { delete next[d] })
  return next
}

/** Limpia un mapa de ausencias (copias de seguridad, datos antiguos). */
export function sanitizeAbsences(raw) {
  const out = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [d, t] of Object.entries(raw)) {
    if (DAY_RE.test(d) && ABSENCE_TYPES[t]) out[d] = t
  }
  return out
}

/** Días que cuentan para el saldo en el modo elegido. */
export function countVacationDays(days, mode, holidays = []) {
  return mode === 'natural' ? days.length : days.filter(d => isWorkingDay(d, holidays)).length
}

/**
 * Saldo de vacaciones de un año.
 * @returns {{ year, allowance, used, remaining, mode }}
 */
export function vacationBalance(absences, year, settings, holidays = []) {
  const { allowance, mode } = vacationConfig(settings)
  const prefix = `${year}-`
  const days = Object.entries(absences || {})
    .filter(([d, t]) => t === 'vacation' && d.startsWith(prefix))
    .map(([d]) => d)
  const used = countVacationDays(days, mode, holidays)
  return { year, allowance, used, remaining: allowance - used, mode }
}

/** Número de días de cada tipo en un mes ('yyyy-MM'). */
export function absencesInMonth(absences, month) {
  const counts = { vacation: 0, sick: 0, off: 0 }
  for (const [d, t] of Object.entries(absences || {})) {
    if (d.startsWith(`${month}-`) && counts[t] !== undefined) counts[t] += 1
  }
  return counts
}
