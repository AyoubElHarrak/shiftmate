// src/utils/stats.js
//
// Estadísticas avanzadas del año: el mejor mes, lo que ganas de verdad por
// hora (neto y bruto), la media de horas a la semana, el día que más
// trabajas y la comparación con el año anterior (entero y en lo que va de
// año, mes a mes).

import { parseISO, differenceInCalendarDays } from 'date-fns'
import { calcYear } from './payroll'
import { shiftHours } from './shifts'

const round2 = n => Math.round(n * 100) / 100
/** Cambio en % (null si no hay con qué comparar). */
export const change = (now, before) => (before > 0 ? round2((now - before) / before * 100) : null)

/**
 * @returns {null | { best, worst, netPerHour, grossPerHour, avgWeekly, nightShare,
 *   topWeekday, monthsWorked, vsPrev: { hours, net, netPerHour, prevNet, prevHours } | null,
 *   ytd: { months, hours, net, prevHours, prevNet, hoursChange, netChange } | null }}
 */
export function yearStats(entries = [], jobs = [], holidays = [], year, now = new Date()) {
  const cur = calcYear(entries, jobs, holidays, year)
  const t = cur.total
  if (!t.hours.total) return null
  const prev = calcYear(entries, jobs, holidays, year - 1)

  const worked = cur.months.map((m, i) => ({ ...m, index: i })).filter(m => m.hours > 0)
  const best = worked.reduce((a, b) => (b.net > a.net ? b : a))
  const worst = worked.reduce((a, b) => (b.net < a.net ? b : a))

  // Semanas transcurridas: hasta hoy si es el año en curso
  const list = entries.filter(e => e?.start && parseISO(e.start).getFullYear() === year)
  const first = list.reduce((m, e) => Math.min(m, parseISO(e.start).getTime()), Infinity)
  const end = year === now.getFullYear() ? now : new Date(year, 11, 31)
  const weeks = Math.max(1, (differenceInCalendarDays(end, new Date(first)) + 1) / 7)

  const byWeekday = Array(7).fill(0)
  list.forEach(e => { byWeekday[(parseISO(e.start).getDay() + 6) % 7] += shiftHours(e) })
  const topWeekday = byWeekday.indexOf(Math.max(...byWeekday))

  const p = prev.total
  const vsPrev = p.hours.total > 0 ? {
    prevHours: p.hours.total,
    prevNet: p.net,
    hours: change(t.hours.total, p.hours.total),
    net: change(t.net, p.net),
    netPerHour: change(t.net / t.hours.total, p.net / p.hours.total)
  } : null

  // En lo que va de año: los mismos meses de los dos años
  let ytd = null
  if (year === now.getFullYear() && vsPrev) {
    const n = now.getMonth() + 1
    const sum = (months, k) => round2(months.slice(0, n).reduce((s, m) => s + m[k], 0))
    const h = sum(cur.months, 'hours'), net = sum(cur.months, 'net')
    const ph = sum(prev.months, 'hours'), pn = sum(prev.months, 'net')
    ytd = { months: n, hours: h, net, prevHours: ph, prevNet: pn, hoursChange: change(h, ph), netChange: change(net, pn) }
  }

  return {
    best: { index: best.index, net: best.net, hours: best.hours },
    worst: worked.length > 1 ? { index: worst.index, net: worst.net, hours: worst.hours } : null,
    monthsWorked: worked.length,
    netPerHour: round2(t.net / t.hours.total),
    grossPerHour: round2(t.gross / t.hours.total),
    avgWeekly: round2(t.hours.total / weeks),
    nightShare: round2(t.hours.night / t.hours.total),
    topWeekday,
    vsPrev,
    ytd
  }
}
