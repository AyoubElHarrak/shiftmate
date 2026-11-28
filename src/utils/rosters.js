// src/utils/rosters.js
//
// Cuadrantes rotativos: una secuencia de turnos tipo (mañana, tarde, noche,
// libre…) que se repite día a día. A partir de un día de inicio y un número
// de semanas se generan los turnos planificados.
//
//   pattern = ['M', 'M', 'T', 'T', 'N', 'N', 'L', 'L']
//   types   = { M: { from: {hours, minutes}, to: {...} }, ... }  (L = libre)

import { addDays, format, parseISO } from 'date-fns'
import { buildShift } from './shifts'

export const FREE = 'L'

export const DEFAULT_TYPES = {
  M: { from: { hours: 6, minutes: 0 },  to: { hours: 14, minutes: 0 } },
  T: { from: { hours: 14, minutes: 0 }, to: { hours: 22, minutes: 0 } },
  N: { from: { hours: 22, minutes: 0 }, to: { hours: 6, minutes: 0 } }
}
export const TYPE_KEYS = ['M', 'T', 'N']

export const TYPE_COLORS = { M: '#F59E0B', T: '#0EA5E9', N: '#6366F1', L: '#94A3B8' }

// Rotaciones habituales para empezar
export const PRESETS = [
  { id: 'mtnl', pattern: 'MMTTNNLL' },
  { id: 'week', pattern: 'MMMMMLL' },
  { id: 'alt',  pattern: 'MMMMMLLTTTTTLL' },
  { id: 'nights', pattern: 'NNNNLLLL' }
]

const MAX_PATTERN = 42
const MAX_WEEKS = 26

const validTime = t => t && Number.isInteger(t.hours) && Number.isInteger(t.minutes) &&
  t.hours >= 0 && t.hours < 24 && t.minutes >= 0 && t.minutes < 60

/** Ajustes del cuadrante con valores por defecto. */
export function rosterConfig(settings = {}) {
  const r = settings?.roster || {}
  const types = {}
  for (const k of TYPE_KEYS) {
    const t = r.types?.[k]
    types[k] = t && validTime(t.from) && validTime(t.to) ? t : DEFAULT_TYPES[k]
  }
  const pattern = Array.isArray(r.pattern)
    ? r.pattern.filter(k => k === FREE || TYPE_KEYS.includes(k)).slice(0, MAX_PATTERN)
    : PRESETS[0].pattern.split('')
  const weeks = Math.min(MAX_WEEKS, Math.max(1, parseInt(r.weeks, 10) || 4))
  return { types, pattern, weeks, jobId: r.jobId || null }
}

export const addToPattern = (pattern, key) => (pattern.length >= MAX_PATTERN ? pattern : [...pattern, key])
export const clampWeeks = w => Math.min(MAX_WEEKS, Math.max(1, w))

/**
 * Turnos del cuadrante desde `startDay` durante `weeks` semanas.
 * Los días de vacaciones o baja (`absences`) no se planifican.
 * @returns {Array<{ start, end, jobId, rosterType }>}
 */
export function generateRoster({ pattern, types, startDay, weeks, jobId = null, absences = {} }) {
  if (!Array.isArray(pattern) || !pattern.length) return []
  const days = clampWeeks(weeks) * 7
  const first = parseISO(startDay)
  const out = []
  for (let i = 0; i < days; i++) {
    const key = pattern[i % pattern.length]
    if (key === FREE || !types[key]) continue
    const day = format(addDays(first, i), 'yyyy-MM-dd')
    if (absences[day]) continue
    out.push({ ...buildShift(day, types[key].from, types[key].to), jobId, rosterType: key })
  }
  return out
}
