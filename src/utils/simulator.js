// src/utils/simulator.js
//
// Simulador de nómina: «¿y si hago 3 noches más?», «¿y si me suben un 5 %?».
// Parte de la nómina estimada del mes de un perfil y le aplica:
//   - una subida (%) al sueldo base, los pluses, los conceptos extra y las
//     pagas extra (no a los «otros conceptos», que son gastos);
//   - turnos de más, de las horas que digas, de día o de noche (22:00–06:00)
//     y en día normal o festivo.
// Las deducciones se recalculan con los % del perfil (el IRPF sigue siendo
// el mismo %: es una simulación del mes, no de todo el año).

import { calcJobPayroll, deductionsFor } from './payroll'
import { calcSummary } from './calculations'

const round2 = n => Math.round(n * 100) / 100
const num = v => {
  const n = parseFloat(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

// Un lunes cualquiera para colocar los turnos simulados
const SIM_DAY = '2000-01-03'

/** Perfil con la subida aplicada a todo lo que es sueldo. */
export function raisedJob(job = {}, raisePct = 0) {
  const k = 1 + num(raisePct) / 100
  if (k === 1) return job
  const scale = v => round2(num(v) * k)
  return {
    ...job,
    hourlyRate: scale(job.hourlyRate),
    extraNightRate: scale(job.extraNightRate),
    extraHolidayRate: scale(job.extraHolidayRate),
    overtimeRate: scale(job.overtimeRate),
    extraPayAmount: scale(job.extraPayAmount),
    earningsExtras: (job.earningsExtras || []).map(c => ({ ...c, amount: scale(c.amount) }))
  }
}

/** Turnos simulados: `count` turnos de `hours` horas, de noche o de día. */
export function simulatedShifts(count, hours, night = false) {
  const n = Math.min(62, Math.max(0, Math.floor(num(count))))
  const h = Math.min(24, Math.max(0, num(hours)))
  if (!n || !h) return []
  const [y, m, d] = SIM_DAY.split('-').map(Number)
  return Array.from({ length: n }, () => {
    const start = new Date(y, m - 1, d, night ? 22 : 8, 0)
    const end = new Date(start.getTime() + h * 3600000)
    return { start: start.toISOString(), end: end.toISOString() }
  })
}

/**
 * @param {Array} entries  turnos del perfil en el mes
 * @param {object} job
 * @param {string[]} holidays
 * @param {{ extraShifts?, shiftHours?, night?, holiday?, raisePct? }} what
 * @param {object} options opciones de calcJobPayroll (includeMonthly, month)
 * @returns {{ before, after, diff: { gross, net, hours } }}
 */
export function simulatePayroll(entries, job = {}, holidays = [], what = {}, options = { includeMonthly: true }) {
  const before = calcJobPayroll(entries, job, holidays, options)
  const raised = raisedJob(job, what.raisePct)
  const base = calcJobPayroll(entries, raised, holidays, options)
  const extra = calcSummary(
    simulatedShifts(what.extraShifts, what.shiftHours, what.night),
    raised,
    what.holiday ? [SIM_DAY, '2000-01-04'] : []
  )
  const gross = base.gross + extra.pay.total
  const d = deductionsFor(raised, gross)
  const net = gross - d.total + base.nonTaxable
  const after = {
    hours: round2(base.hours.total + extra.hours.total),
    gross: round2(gross),
    deductions: round2(d.total),
    net: round2(net)
  }
  return {
    before: { hours: before.hours.total, gross: before.gross, deductions: before.deductions.total, net: before.net },
    after,
    diff: {
      hours: round2(after.hours - before.hours.total),
      gross: round2(after.gross - before.gross),
      net: round2(after.net - before.net)
    }
  }
}
