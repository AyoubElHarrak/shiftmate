// src/utils/payroll.js
//
// Nómina estimada a partir de los turnos y los perfiles de trabajo.
//
// Por cada perfil:
//   bruto por horas = horas × salario base + pluses de nocturnidad y festivos
//                     + horas extra semanales × plus horas extra
//   conceptos extra (+ €/mes)        → se suman al bruto (tributan)
//   pagas extra                      → en sus meses (p. ej. junio y diciembre)
//                                       o prorrateadas cada mes; tributan
//   IRPF %, SS %, otras deducciones % → se descuentan del bruto
//   otros conceptos (€/mes)          → se suman al neto (no tributan:
//                                       dietas, transporte…)
//   neto = bruto − deducciones + otros conceptos
//
// Los importes mensuales fijos (conceptos extra y otros conceptos) solo se
// aplican en el resumen mensual (`includeMonthly: true`) y solo a los perfiles
// con algún turno en ese mes.

import { calcSummary } from './calculations'
import { jobForShift, shiftHours } from './shifts'
import { startOfWeek, parseISO } from 'date-fns'
import { monthInitial } from '../i18n'

const round2 = n => Math.round(n * 100) / 100
const num    = v => {
  const n = parseFloat(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}
const sumAmounts = list =>
  (Array.isArray(list) ? list : []).reduce((s, c) => s + num(c?.amount), 0)

export const NO_JOB = '__sin_perfil__'

// Meses en que se cobran las pagas extra según cuántas haya al año
export const EXTRA_PAY_MONTHS = { 1: [12], 2: [6, 12], 3: [3, 6, 12], 4: [3, 6, 9, 12] }

/** Ajustes de pagas extra de un perfil. */
export function extraPayConfig(job = {}) {
  const count = Math.min(4, Math.max(0, parseInt(job.extraPaysCount, 10) || 0))
  return {
    count,
    amount: num(job.extraPayAmount),
    prorated: job.extraPaysMode === 'prorated',
    months: EXTRA_PAY_MONTHS[count] || []
  }
}

/**
 * Importe de pagas extra de un perfil en un mes (1–12).
 * Prorrateadas: (pagas × importe) / 12 cada mes. Si no: el importe entero en
 * los meses que tocan.
 */
export function extraPayFor(job, month) {
  const c = extraPayConfig(job)
  if (!c.count || !c.amount) return 0
  if (c.prorated) return c.count * c.amount / 12
  return c.months.includes(month) ? c.amount : 0
}

// Mes (1–12) del resumen: el que se indique o el del primer turno
const monthOf = (option, entries) => {
  if (option instanceof Date) return option.getMonth() + 1
  if (Number.isInteger(option)) return option
  const first = (Array.isArray(entries) ? entries : []).find(e => e?.start)
  return first ? parseISO(first.start).getMonth() + 1 : null
}

/**
 * Horas extra: en cada semana (lunes–domingo) las horas pagadas que superan
 * la jornada semanal del perfil. Solo cuenta los turnos recibidos, así que en
 * el resumen mensual una semana partida entre dos meses se evalúa por partes.
 */
export function overtimeHours(entries, weeklyLimit) {
  const limit = num(weeklyLimit)
  if (!limit) return 0
  const byWeek = new Map()
  for (const e of Array.isArray(entries) ? entries : []) {
    if (!e?.start || !e?.end) continue
    const key = startOfWeek(parseISO(e.start), { weekStartsOn: 1 }).getTime()
    byWeek.set(key, (byWeek.get(key) || 0) + shiftHours(e))
  }
  let extra = 0
  for (const h of byWeek.values()) extra += Math.max(0, h - limit)
  return extra
}

/** Deducciones (IRPF, Seguridad Social y otras, en % del bruto) de un bruto. */
export function deductionsFor(job = {}, gross = 0) {
  const irpf  = gross * num(job.irpfReduction) / 100
  const ss    = gross * num(job.socialSecurityReduction) / 100
  const other = gross * sumAmounts(job.deductionExtras) / 100
  return { irpf, ss, other, total: irpf + ss + other }
}

/** Nómina de un único perfil para una lista de turnos. */
export function calcJobPayroll(entries, job = {}, holidays = [], { includeMonthly = false, month } = {}) {
  const summary = calcSummary(entries, job, holidays)
  const otHours = overtimeHours(entries, job.weeklyHoursLimit)
  const otPay   = otHours * num(job.overtimeRate)
  const hours   = { ...summary.hours, overtime: round2(otHours) }
  const pay     = { ...summary.pay, overtime: round2(otPay), total: round2(summary.pay.total + otPay) }
  const hourly  = pay.total

  const extras     = includeMonthly ? sumAmounts(job.earningsExtras) : 0
  const extraPay   = includeMonthly ? extraPayFor(job, monthOf(month, entries)) : 0
  const gross      = hourly + extras + extraPay
  const { irpf, ss, other, total: deductions } = deductionsFor(job, gross)
  const nonTaxable = includeMonthly ? sumAmounts(job.otherConcepts) : 0

  return {
    hours,
    pay,
    extras:     round2(extras),
    extraPay:   round2(extraPay),
    gross:      round2(gross),
    deductions: {
      irpf:  round2(irpf),
      ss:    round2(ss),
      other: round2(other),
      total: round2(deductions)
    },
    nonTaxable: round2(nonTaxable),
    net:        round2(gross - deductions + nonTaxable)
  }
}

/**
 * Nómina de varios perfiles: agrupa los turnos por perfil, calcula cada uno
 * y suma los totales.
 * @returns {{ byJob: Array<{ job, ...payroll }>, total: payroll }}
 */
export function calcPayroll(entries, jobs = [], holidays = [], options = {}) {
  const groups = new Map()
  for (const e of Array.isArray(entries) ? entries : []) {
    if (!e || !e.start || !e.end) continue
    const job = jobForShift(e, jobs)
    const key = job ? job.id : NO_JOB
    if (!groups.has(key)) groups.set(key, { job, entries: [] })
    groups.get(key).entries.push(e)
  }

  const byJob = [...groups.values()].map(({ job, entries: list }) => ({
    job: job || null,
    ...calcJobPayroll(list, job || {}, holidays, options)
  }))

  const add = path => round2(byJob.reduce((s, r) => s + path(r), 0))
  const total = {
    hours: {
      total:   add(r => r.hours.total),
      normal:  add(r => r.hours.normal),
      night:   add(r => r.hours.night),
      holiday: add(r => r.hours.holiday),
      overtime: add(r => r.hours.overtime)
    },
    pay: {
      base:    add(r => r.pay.base),
      night:   add(r => r.pay.night),
      holiday: add(r => r.pay.holiday),
      overtime: add(r => r.pay.overtime),
      total:   add(r => r.pay.total)
    },
    extras:     add(r => r.extras),
    extraPay:   add(r => r.extraPay),
    gross:      add(r => r.gross),
    deductions: {
      irpf:  add(r => r.deductions.irpf),
      ss:    add(r => r.deductions.ss),
      other: add(r => r.deductions.other),
      total: add(r => r.deductions.total)
    },
    nonTaxable: add(r => r.nonTaxable),
    net:        add(r => r.net)
  }
  return { byJob, total }
}


/**
 * Resumen de un año: nómina de cada mes (con sus importes mensuales fijos) y
 * la suma del año. Cada turno cuenta en el mes en que empieza.
 * @returns {{ months: Array<{ label, hours, net }>, total: payroll }}
 */
export function calcYear(entries, jobs = [], holidays = [], year) {
  const list = Array.isArray(entries) ? entries : []
  const perMonth = Array.from({ length: 12 }, (_, m) => {
    const label = monthInitial(m)
    const from = new Date(year, m, 1)
    const to   = new Date(year, m + 1, 1)
    const inMonth = list.filter(e => {
      if (!e?.start) return false
      const d = parseISO(e.start)
      return d >= from && d < to
    })
    return { label, ...calcPayroll(inMonth, jobs, holidays, { includeMonthly: true, month: m + 1 }).total }
  })
  const add = path => round2(perMonth.reduce((s, r) => s + path(r), 0))
  return {
    months: perMonth.map(r => ({ label: r.label, hours: r.hours.total, net: r.net, gross: r.gross })),
    total: {
      hours:      { total: add(r => r.hours.total), night: add(r => r.hours.night), holiday: add(r => r.hours.holiday), overtime: add(r => r.hours.overtime || 0) },
      pay:        { base: add(r => r.pay.base), night: add(r => r.pay.night), holiday: add(r => r.pay.holiday), overtime: add(r => r.pay.overtime) },
      extras:     add(r => r.extras),
      extraPay:   add(r => r.extraPay),
      gross:      add(r => r.gross),
      deductions: { irpf: add(r => r.deductions.irpf), ss: add(r => r.deductions.ss), other: add(r => r.deductions.other), total: add(r => r.deductions.total) },
      nonTaxable: add(r => r.nonTaxable),
      net:        add(r => r.net)
    }
  }
}

/**
 * Progreso hacia el objetivo mensual.
 * @param {{ type: 'hours'|'net', value: number }|null} goal
 * @param {object} monthTotal total de calcPayroll del mes
 * @returns {null | { current, target, ratio, remaining, type }}
 */
export function goalProgress(goal, monthTotal) {
  const target = num(goal?.value)
  if (!goal || !target || target <= 0) return null
  const current = goal.type === 'net' ? (monthTotal?.net || 0) : (monthTotal?.hours?.total || 0)
  return {
    type: goal.type === 'net' ? 'net' : 'hours',
    current: round2(current),
    target,
    ratio: Math.min(1, Math.max(0, current / target)),
    remaining: round2(Math.max(0, target - current))
  }
}

/**
 * De dónde sale el bruto: sueldo base, cada plus, conceptos extra y pagas
 * extra, con su parte del total. Solo las partes con importe.
 * @returns {{ total, parts: Array<{ key, amount, share }>, plusShare }}
 */
export function grossComposition(t) {
  const parts = [
    ['base', t?.pay?.base], ['night', t?.pay?.night], ['holiday', t?.pay?.holiday],
    ['overtime', t?.pay?.overtime], ['extras', t?.extras], ['extraPay', t?.extraPay]
  ].map(([key, v]) => ({ key, amount: round2(v || 0) })).filter(p => p.amount > 0)
  const total = round2(parts.reduce((s, p) => s + p.amount, 0))
  const withShare = parts.map(p => ({ ...p, share: total ? p.amount / total : 0 }))
  const plus = withShare.filter(p => ['night', 'holiday', 'overtime'].includes(p.key)).reduce((s, p) => s + p.amount, 0)
  return { total, parts: withShare, plusShare: total ? plus / total : 0 }
}
