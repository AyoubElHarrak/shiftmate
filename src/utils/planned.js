// src/utils/planned.js
//
// Turnos planificados: los que todavía no se han trabajado (el cuadrante).
// Se guardan aparte de los fichajes, con la misma forma
//   { id, start, end, jobId?, breakMinutes?, note? }
// y no cuentan en las horas ni en la nómina hasta que se confirman. Sirven
// para la previsión del mes: lo trabajado más lo que queda planificado.
//
// Cuando se guarda un turno trabajado que se solapa con uno planificado
// (al fichar o al añadirlo a mano), el planificado se quita: ya se ha hecho.

import { parseISO } from 'date-fns'
import { findOverlap } from './shifts'
import { entriesBetween } from './periods'
import { calcPayroll } from './payroll'

const valid = s => s && typeof s === 'object' && typeof s.start === 'string' && typeof s.end === 'string' &&
  !Number.isNaN(Date.parse(s.start)) && !Number.isNaN(Date.parse(s.end))

/** Limpia una lista de turnos planificados (datos guardados o copias). */
export function sanitizePlanned(raw) {
  return (Array.isArray(raw) ? raw : []).filter(valid)
}

/** Quita de `planned` los que se solapan con `shift`. */
export function withoutOverlapping(planned, shift) {
  return (planned || []).filter(p => !findOverlap(shift, [p]))
}

/**
 * Añade varios turnos planificados saltándose los que chocan con un turno
 * trabajado o con otro planificado.
 * @returns {{ planned: Array, added: number, skipped: number }}
 */
export function addPlannedShifts(planned, shifts, entries, makeId) {
  const out = [...(planned || [])]
  let added = 0, skipped = 0
  for (const s of shifts || []) {
    if (findOverlap(s, entries) || findOverlap(s, out)) { skipped += 1; continue }
    out.push({ ...s, id: s.id || makeId() })
    added += 1
  }
  return { planned: out, added, skipped }
}

/** Planificados que ya terminaron (para confirmarlos de una vez). */
export function pastPlanned(planned, now = new Date()) {
  return (planned || []).filter(p => parseISO(p.end) <= now)
}

/**
 * Pasa turnos planificados a trabajados. Los que se solapan con un
 * trabajado no se confirman (se quitan, porque ya hay un fichaje).
 * @returns {{ entries: Array, planned: Array, confirmed: number }}
 */
export function confirmPlanned(entries, planned, ids) {
  const set = new Set(ids)
  const nextEntries = [...(entries || [])]
  let confirmed = 0
  for (const p of planned || []) {
    if (!set.has(p.id)) continue
    if (!findOverlap(p, nextEntries)) {
      nextEntries.push(p)
      confirmed += 1
    }
  }
  return { entries: nextEntries, planned: (planned || []).filter(p => !set.has(p.id)), confirmed }
}

/**
 * Previsión de un periodo: lo trabajado más lo planificado.
 * @returns {{ worked, forecast, plannedCount, plannedHours }} worked y
 * forecast son el `total` de calcPayroll.
 */
export function forecastPeriod(entries, planned, jobs, holidays, from, to, options = { includeMonthly: true }) {
  const real = entriesBetween(entries, from, to)
  const plan = entriesBetween(planned, from, to).filter(p => !findOverlap(p, real))
  const worked   = calcPayroll(real, jobs, holidays, options).total
  const forecast = calcPayroll([...real, ...plan], jobs, holidays, options).total
  return {
    worked,
    forecast,
    plannedCount: plan.length,
    plannedHours: Math.round((forecast.hours.total - worked.hours.total) * 100) / 100
  }
}
