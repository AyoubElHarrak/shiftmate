// src/utils/severance.js
//
// Finiquito e indemnización (Estatuto de los Trabajadores).
//
// Finiquito (lo que te deben al irte, siempre):
//   - los días trabajados del último mes, si aún no te los han pagado;
//   - las vacaciones que has generado este año y no has disfrutado;
//   - la parte de la próxima paga extra que ya has generado (si no las
//     cobras prorrateadas).
// Indemnización (según el motivo):
//   - despido improcedente: 33 días por año (45 por el tiempo antes del
//     12/02/2012), con un máximo de 720 días (o de lo generado antes de
//     2012, hasta 1.260);
//   - despido objetivo (causas económicas, técnicas…): 20 días por año,
//     máximo 12 mensualidades (360 días);
//   - fin de contrato temporal: 12 días por año;
//   - baja voluntaria o despido disciplinario procedente: nada.
// Los periodos de menos de un año se prorratean por meses (un mes empezado
// cuenta entero). Salario diario = bruto anual (con pagas extra) / 365.
// Todo son importes brutos y estimados.

import { differenceInCalendarDays, addMonths, endOfMonth, startOfYear, endOfYear, isValid } from 'date-fns'

const round2 = n => Math.round(n * 100) / 100
const num = v => {
  const n = parseFloat(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

export const REFORM_2012 = new Date(2012, 1, 12)

export const REASONS = {
  improcedente: { days: 33 },
  objetivo:     { days: 20, maxDays: 360 },
  temporal:     { days: 12 },
  voluntaria:   { days: 0 },
  disciplinario:{ days: 0 }
}

/** Meses entre dos fechas, contando el mes empezado como entero. */
export function monthsWorked(from, to) {
  if (!(to > from)) return 0
  let months = 0
  let cursor = from
  while (cursor < to && months < 1200) {
    months += 1
    cursor = addMonths(from, months)
  }
  return months
}

/** Días de indemnización según el motivo y la antigüedad. */
export function severanceDays(reason, start, end) {
  const r = REASONS[reason] || REASONS.voluntaria
  if (!r.days) return { days: 0, months: monthsWorked(start, end) }
  const months = monthsWorked(start, end)
  if (reason !== 'improcedente') {
    const days = (r.days * months) / 12
    return { days: r.maxDays ? Math.min(days, r.maxDays) : days, months }
  }
  // Improcedente: 45 días/año antes del 12/02/2012 y 33 después
  if (start >= REFORM_2012) return { days: Math.min(33 * months / 12, 720), months }
  const before = monthsWorked(start, end < REFORM_2012 ? end : REFORM_2012)
  const after = end > REFORM_2012 ? monthsWorked(REFORM_2012, end) : 0
  const daysBefore = 45 * before / 12
  const total = daysBefore + 33 * after / 12
  const cap = daysBefore > 720 ? Math.min(daysBefore, 1260) : 720
  return { days: Math.min(total, cap), months: before + after }
}

/** Parte generada y no cobrada de la próxima paga extra. */
export function pendingExtraPay({ count = 0, amount = 0, prorated = false, months = [] }, start, end) {
  if (!count || !amount || prorated || !months.length) return 0
  const y = end.getFullYear()
  // Cada paga se cobra a final de su mes y se genera desde la anterior
  const payDates = []
  for (const yy of [y - 1, y, y + 1]) months.forEach(m => payDates.push(endOfMonth(new Date(yy, m - 1, 1))))
  payDates.sort((a, b) => a - b)
  const i = payDates.findIndex(d => d > end)
  if (i <= 0) return 0
  const periodStart = payDates[i - 1]
  const from = start > periodStart ? start : periodStart
  const period = differenceInCalendarDays(payDates[i], periodStart)
  const earned = Math.max(0, differenceInCalendarDays(end, from))
  return amount * Math.min(1, earned / period)
}

/**
 * @param {{ start: Date, end: Date, reason, annualGross, extraPays, vacation: { allowance, mode, used }, includeMonthDays }} input
 */
export function calcSeverance({ start, end, reason = 'voluntaria', annualGross = 0, extraPays = {}, vacation = {}, includeMonthDays = true }) {
  if (!isValid(start) || !isValid(end) || end < start) return null
  const gross = num(annualGross)
  const daily = gross / 365
  const extraYear = (extraPays.count || 0) * (extraPays.amount || 0)
  const monthly = (gross - (extraPays.prorated ? 0 : extraYear)) / 12

  // Días trabajados del último mes
  const monthDays = includeMonthDays ? end.getDate() : 0
  const salaryDays = monthly / 30 * Math.min(30, monthDays)

  // Vacaciones generadas este año y no disfrutadas
  const yStart = start > startOfYear(end) ? start : startOfYear(end)
  const yearDays = differenceInCalendarDays(endOfYear(end), startOfYear(end)) + 1
  const worked = differenceInCalendarDays(end, yStart) + 1
  const allowance = num(vacation.allowance)
  const earned = allowance * worked / yearDays
  const pending = Math.max(0, earned - num(vacation.used))
  const naturalDays = vacation.mode === 'natural' ? pending : pending * 30 / 22
  const vacationPay = naturalDays * daily

  const extraPay = pendingExtraPay(extraPays, start, end)
  const finiquito = salaryDays + vacationPay + extraPay

  const sev = severanceDays(reason, start, end)
  const indemnizacion = sev.days * daily

  return {
    daily: round2(daily),
    salaryDays: round2(salaryDays),
    monthDays,
    vacationDays: Math.round(pending * 10) / 10,
    vacationPay: round2(vacationPay),
    extraPay: round2(extraPay),
    finiquito: round2(finiquito),
    severanceDays: Math.round(sev.days * 100) / 100,
    months: sev.months,
    indemnizacion: round2(indemnizacion),
    total: round2(finiquito + indemnizacion)
  }
}

/** 'dd/mm/aaaa' → Date (o null). */
export function parseDay(text) {
  const m = String(text || '').trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  if (!m) return null
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]))
  return d.getDate() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 ? d : null
}
