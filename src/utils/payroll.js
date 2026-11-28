// src/utils/payroll.js
//
// Nómina estimada a partir de los turnos y los perfiles de trabajo.
//
// Por cada perfil:
//   bruto por horas = horas × salario base + pluses de nocturnidad y festivos
//                     + horas extra semanales × plus horas extra
//   conceptos extra (+ €/mes)        → se suman al bruto (tributan)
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

const round2 = n => Math.round(n * 100) / 100
const num    = v => {
  const n = parseFloat(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}
const sumAmounts = list =>
  (Array.isArray(list) ? list : []).reduce((s, c) => s + num(c?.amount), 0)

export const NO_JOB = '__sin_perfil__'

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

/** Nómina de un único perfil para una lista de turnos. */
export function calcJobPayroll(entries, job = {}, holidays = [], { includeMonthly = false } = {}) {
  const summary = calcSummary(entries, job, holidays)
  const otHours = overtimeHours(entries, job.weeklyHoursLimit)
  const otPay   = otHours * num(job.overtimeRate)
  const hours   = { ...summary.hours, overtime: round2(otHours) }
  const pay     = { ...summary.pay, overtime: round2(otPay), total: round2(summary.pay.total + otPay) }
  const hourly  = pay.total

  const extras     = includeMonthly ? sumAmounts(job.earningsExtras) : 0
  const gross      = hourly + extras
  const irpf       = gross * num(job.irpfReduction) / 100
  const ss         = gross * num(job.socialSecurityReduction) / 100
  const other      = gross * sumAmounts(job.deductionExtras) / 100
  const deductions = irpf + ss + other
  const nonTaxable = includeMonthly ? sumAmounts(job.otherConcepts) : 0

  return {
    hours,
    pay,
    extras:     round2(extras),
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

const MONTH_LABELS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']

/**
 * Resumen de un año: nómina de cada mes (con sus importes mensuales fijos) y
 * la suma del año. Cada turno cuenta en el mes en que empieza.
 * @returns {{ months: Array<{ label, hours, net }>, total: payroll }}
 */
export function calcYear(entries, jobs = [], holidays = [], year) {
  const list = Array.isArray(entries) ? entries : []
  const perMonth = MONTH_LABELS.map((label, m) => {
    const from = new Date(year, m, 1)
    const to   = new Date(year, m + 1, 1)
    const inMonth = list.filter(e => {
      if (!e?.start) return false
      const d = parseISO(e.start)
      return d >= from && d < to
    })
    return { label, ...calcPayroll(inMonth, jobs, holidays, { includeMonthly: true }).total }
  })
  const add = path => round2(perMonth.reduce((s, r) => s + path(r), 0))
  return {
    months: perMonth.map(r => ({ label: r.label, hours: r.hours.total, net: r.net })),
    total: {
      hours:      { total: add(r => r.hours.total), night: add(r => r.hours.night), holiday: add(r => r.hours.holiday), overtime: add(r => r.hours.overtime || 0) },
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
