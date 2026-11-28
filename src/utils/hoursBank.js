// src/utils/hoursBank.js
//
// Jornada de contrato y bolsa de horas de un perfil.
//
// Horas que tocaban: la jornada semanal del contrato repartida entre los días
// laborables (lunes a viernes: jornada / 5 cada uno). No cuentan los
// festivos ni los días marcados como vacaciones, baja o día libre. Así una
// semana completa siempre suma la jornada, también si trabajas en fin de
// semana.
//
// Diferencia = horas trabajadas − horas que tocaban. Si es positiva son horas
// de más (complementarias en un contrato a tiempo parcial); si es negativa,
// horas que se deben. La bolsa es esa diferencia acumulada en el año,
// contando desde el primer turno del perfil (antes no se usaba la app).

import { addDays, format, startOfDay, parseISO } from 'date-fns'
import { entriesBetween } from './periods'
import { jobForShift, shiftHours } from './shifts'

const round2 = n => Math.round(n * 100) / 100
const num = v => {
  const n = parseFloat(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

/** Horas de contrato entre [from, to). */
export function expectedHours(contractHours, from, to, { absences = {}, holidays = [] } = {}) {
  const perDay = num(contractHours) / 5
  if (!perDay) return 0
  const hol = new Set(holidays)
  let total = 0
  for (let d = startOfDay(from); d < to; d = addDays(d, 1)) {
    const wd = d.getDay()
    if (wd === 0 || wd === 6) continue
    const key = format(d, 'yyyy-MM-dd')
    if (hol.has(key) || absences[key]) continue
    total += perDay
  }
  return round2(total)
}

/**
 * Balance de un perfil en [from, to), sin pasar de `now` (lo que aún no ha
 * llegado no cuenta como horas debidas).
 * @returns {{ expected, worked, diff }}
 */
export function hoursBalance(entries, jobs, job, from, to, { absences = {}, holidays = [], now = new Date(), since = null } = {}) {
  if (since && since > from) from = since
  const limit = startOfDay(addDays(now, 1))
  const end = to < limit ? to : limit
  if (end <= from) return { expected: 0, worked: 0, diff: 0 }
  const worked = entriesBetween(entries, from, end)
    .filter(e => jobForShift(e, jobs)?.id === job.id)
    .reduce((s, e) => s + shiftHours(e), 0)
  const expected = expectedHours(job.contractHours, from, end, { absences, holidays })
  return { expected, worked: round2(worked), diff: round2(worked - expected) }
}

/** Mes y bolsa del año para cada perfil con jornada de contrato. */
export function hoursBank(entries, jobs, { monthStart, year, absences, holidays, now = new Date(), onlyJobId = null }) {
  return (jobs || [])
    .filter(j => num(j.contractHours) > 0 && (!onlyJobId || j.id === onlyJobId))
    .map(job => {
      const first = (entries || [])
        .filter(e => e?.start && jobForShift(e, jobs)?.id === job.id)
        .reduce((min, e) => (!min || e.start < min ? e.start : min), null)
      const since = first ? startOfDay(parseISO(first)) : startOfDay(addDays(now, 1))
      const opts = { absences, holidays, now, since }
      return {
        job,
        month: hoursBalance(entries, jobs, job, monthStart,
          new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1), opts),
        year: hoursBalance(entries, jobs, job, new Date(year, 0, 1), new Date(year + 1, 0, 1), opts)
      }
    })
}
