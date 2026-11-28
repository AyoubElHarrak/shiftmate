// src/utils/shifts.js
//
// Utilidades para turnos (fichajes). Un turno es
//   { id, start: ISO, end: ISO, jobId?: string }
// y pertenece al día en que empieza.

import { parseISO, format, isSameDay } from 'date-fns'
import { normalizeShift } from './calculations'

/**
 * Construye las fechas de un turno a partir del día y las horas.
 * Si la salida es anterior o igual a la entrada, termina al día siguiente.
 * @param {string} day 'yyyy-MM-dd'
 * @param {{hours: number, minutes: number}} from
 * @param {{hours: number, minutes: number}} to
 */
export function buildShift(day, from, to) {
  const [y, m, d] = day.split('-').map(n => parseInt(n, 10))
  const start = new Date(y, m - 1, d, from.hours, from.minutes, 0, 0)
  let end     = new Date(y, m - 1, d, to.hours, to.minutes, 0, 0)
  if (end <= start) end = new Date(y, m - 1, d + 1, to.hours, to.minutes, 0, 0)
  return { start: start.toISOString(), end: end.toISOString() }
}

/** Turnos que empiezan en el día dado, ordenados por hora de entrada. */
export function shiftsOnDay(entries, day) {
  const date = typeof day === 'string' ? parseISO(day) : day
  return (Array.isArray(entries) ? entries : [])
    .filter(e => e && e.start && isSameDay(parseISO(e.start), date))
    .sort((a, b) => parseISO(a.start) - parseISO(b.start))
}

/**
 * Devuelve el primer turno de `entries` que se solapa con `shift`
 * (ignorando el que tenga el mismo id), o undefined si no hay ninguno.
 */
export function findOverlap(shift, entries) {
  const [s, e] = normalizeShift(shift.start, shift.end)
  return (Array.isArray(entries) ? entries : []).find(other => {
    if (!other || !other.start || !other.end) return false
    if (shift.id && other.id === shift.id) return false
    const [os, oe] = normalizeShift(other.start, other.end)
    return s < oe && os < e
  })
}

/** Duración de un turno en horas. */
export function shiftHours(shift) {
  const [s, e] = normalizeShift(shift.start, shift.end)
  return (e - s) / 3600000
}

/** 'HH:mm–HH:mm' de un turno. */
export function shiftLabel(shift) {
  const [s, e] = normalizeShift(shift.start, shift.end)
  const nextDay = !isSameDay(s, e) ? ' (+1)' : ''
  return `${format(s, 'HH:mm')}–${format(e, 'HH:mm')}${nextDay}`
}

/** Perfil de trabajo de un turno; los turnos sin perfil usan el primero. */
export function jobForShift(shift, jobs) {
  const list = Array.isArray(jobs) ? jobs : []
  return list.find(j => j.id === shift?.jobId) || list[0]
}
