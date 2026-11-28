// src/utils/workLimits.js
//
// Control legal de jornada (Estatuto de los Trabajadores). Avisos, no
// bloqueos: muchos convenios permiten repartir la jornada de otra forma.
//   - Más de 9 horas de trabajo efectivo en un día (art. 34.3), salvo convenio.
//   - Menos de 12 horas de descanso entre el final de una jornada y el
//     comienzo de la siguiente (art. 34.3).
//   - Más de 6 días seguidos trabajando: el descanso semanal es de día y
//     medio (art. 37.1); se puede acumular en periodos de hasta 14 días.
//   - Más de 40 horas por semana de media en el año (art. 34.1).
//   - Más de 80 horas extra en el año (art. 35.2), contando como extra lo que
//     pasa de 40 horas cada semana.
// Cada jornada son los turnos que empiezan el mismo día (un turno partido es
// una sola jornada).

import { parseISO, format, addDays, differenceInCalendarDays, startOfWeek, startOfYear } from 'date-fns'
import { normalizeShift } from './calculations'
import { shiftHours } from './shifts'

export const DEFAULT_LIMITS = { enabled: true, maxDaily: 9, minRest: 12, maxStreak: 6, weeklyAvg: 40, overtimeYear: 80 }

const num = (v, d) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : d
}

/** Límites guardados con valores por defecto. */
export function workLimits(settings = {}) {
  const w = settings.workLimits || {}
  return {
    ...DEFAULT_LIMITS,
    enabled: w.enabled !== false,
    maxDaily: num(w.maxDaily, DEFAULT_LIMITS.maxDaily),
    minRest: num(w.minRest, DEFAULT_LIMITS.minRest)
  }
}

/** Jornadas: turnos agrupados por el día en que empiezan, en orden. */
export function workDays(shifts) {
  const map = new Map()
  for (const s of Array.isArray(shifts) ? shifts : []) {
    if (!s?.start || !s?.end) continue
    const [st, en] = normalizeShift(s.start, s.end)
    const day = format(st, 'yyyy-MM-dd')
    const d = map.get(day) || { day, start: st, end: en, hours: 0, planned: false }
    if (st < d.start) d.start = st
    if (en > d.end) d.end = en
    d.hours += shiftHours(s)
    d.planned = d.planned || !!s.planned
    map.set(day, d)
  }
  return [...map.values()].sort((a, b) => a.start - b.start)
}

/**
 * Avisos de un periodo [from, to) (por días). Los turnos planificados se
 * revisan también y el aviso lo indica.
 * @returns {Array<{ type: 'daily'|'rest'|'streak', day, value, planned }>}
 */
export function dayWarnings({ entries = [], planned = [], from, to, settings = {} }) {
  const lim = workLimits(settings)
  if (!lim.enabled) return []
  const days = workDays([...entries, ...planned.map(p => ({ ...p, planned: true }))])
  const inRange = d => (!from || parseISO(d) >= from) && (!to || parseISO(d) < to)
  const out = []
  let streak = 0
  days.forEach((d, i) => {
    if (d.hours > lim.maxDaily + 0.01 && inRange(d.day)) out.push({ type: 'daily', day: d.day, value: d.hours, planned: d.planned })
    const prev = days[i - 1]
    if (prev) {
      const rest = (d.start - prev.end) / 3600000
      if (rest < lim.minRest - 0.01 && inRange(d.day)) out.push({ type: 'rest', day: d.day, value: Math.max(0, rest), planned: d.planned || prev.planned })
      streak = differenceInCalendarDays(parseISO(d.day), parseISO(prev.day)) === 1 ? streak + 1 : 1
    } else streak = 1
    const next = days[i + 1]
    const ends = !next || differenceInCalendarDays(parseISO(next.day), parseISO(d.day)) !== 1
    if (ends && streak > lim.maxStreak && inRange(d.day)) {
      out.push({ type: 'streak', day: d.day, value: streak, from: format(addDays(parseISO(d.day), 1 - streak), 'yyyy-MM-dd'), planned: d.planned })
    }
  })
  return out.sort((a, b) => a.day.localeCompare(b.day))
}

/**
 * Límites del año (solo turnos trabajados hasta `now`).
 * @returns {{ avgWeekly, weeks, overtime, avgOver: boolean, overtimeOver: boolean }}
 */
export function yearLimits(entries = [], year, settings = {}, now = new Date()) {
  const lim = workLimits(settings)
  const list = entries.filter(e => e?.start && parseISO(e.start).getFullYear() === year && parseISO(e.start) <= now)
  if (!list.length) return null
  const first = list.reduce((m, e) => (parseISO(e.start) < m ? parseISO(e.start) : m), parseISO(list[0].start))
  const begin = first > startOfYear(new Date(year, 0, 1)) ? first : startOfYear(new Date(year, 0, 1))
  const endDay = now.getFullYear() === year ? now : new Date(year, 11, 31)
  const weeks = Math.max(1, (differenceInCalendarDays(endDay, begin) + 1) / 7)
  const byWeek = new Map()
  let total = 0
  for (const e of list) {
    const h = shiftHours(e)
    total += h
    const k = startOfWeek(parseISO(e.start), { weekStartsOn: 1 }).getTime()
    byWeek.set(k, (byWeek.get(k) || 0) + h)
  }
  let overtime = 0
  for (const h of byWeek.values()) overtime += Math.max(0, h - lim.weeklyAvg)
  const avgWeekly = Math.round(total / weeks * 100) / 100
  return {
    avgWeekly,
    weeks: Math.round(weeks),
    overtime: Math.round(overtime * 100) / 100,
    avgOver: lim.enabled && avgWeekly > lim.weeklyAvg,
    overtimeOver: lim.enabled && overtime > lim.overtimeYear
  }
}
