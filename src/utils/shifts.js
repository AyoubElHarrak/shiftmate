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

/** Horas pagadas de un turno (duración menos el descanso no retribuido). */
export function shiftHours(shift) {
  const [s, e] = normalizeShift(shift.start, shift.end)
  const mins = (e - s) / 60000
  const brk = Math.min(Math.max(0, Number(shift.breakMinutes) || 0), mins)
  return (mins - brk) / 60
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

const floorToMinute = d => {
  const x = new Date(d)
  x.setSeconds(0, 0)
  return x
}

/** Abre un fichaje en curso (se guarda hasta fichar la salida). */
export function openShift(jobId, now = new Date()) {
  return { start: floorToMinute(now).toISOString(), jobId: jobId ?? null }
}

/**
 * Cierra el fichaje en curso y devuelve el turno resultante.
 * @returns {{ shift?: object, error?: 'too-short' | 'overlap', clash?: object }}
 */
export function closeShift(active, entries = [], now = new Date()) {
  const start = floorToMinute(parseISO(active.start))
  const end   = floorToMinute(now)
  if (end - start < 60000) return { error: 'too-short' }
  const shift = { start: start.toISOString(), end: end.toISOString(), jobId: active.jobId ?? null }
  const clash = findOverlap(shift, entries)
  if (clash) return { error: 'overlap', clash }
  return { shift }
}

/** Tiempo transcurrido 'H:MM:SS'. */
export function elapsedLabel(startIso, now = new Date()) {
  const secs = Math.max(0, Math.floor((now - parseISO(startIso)) / 1000))
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = secs % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/**
 * Turnos más repetidos (mismo perfil y mismas horas), para añadirlos con un
 * toque. Solo los que se repiten al menos 2 veces; los más usados primero y,
 * a igualdad, los más recientes.
 * @returns {Array<{ jobId, from: {hours, minutes}, to: {hours, minutes}, count }>}
 */
export function frequentShifts(entries, limit = 4) {
  const groups = new Map()
  for (const e of Array.isArray(entries) ? entries : []) {
    if (!e?.start || !e?.end) continue
    const [s, en] = normalizeShift(e.start, e.end)
    const key = `${e.jobId || ''}|${format(s, 'HH:mm')}|${format(en, 'HH:mm')}`
    const g = groups.get(key) || {
      jobId: e.jobId || null,
      from:  { hours: s.getHours(), minutes: s.getMinutes() },
      to:    { hours: en.getHours(), minutes: en.getMinutes() },
      count: 0,
      last:  0
    }
    g.count += 1
    g.last = Math.max(g.last, s.getTime())
    groups.set(key, g)
  }
  return [...groups.values()]
    .filter(g => g.count >= 2)
    .sort((a, b) => b.count - a.count || b.last - a.last)
    .slice(0, limit)
    .map(({ last, ...g }) => g)
}
