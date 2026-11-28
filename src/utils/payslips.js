// src/utils/payslips.js
//
// Nóminas reales: lo que el usuario cobró de verdad cada mes, por perfil de
// trabajo, para compararlo con la nómina estimada por la app.
//
// Se guardan como { 'yyyy-MM': { [jobId]: { net, gross?, irpf? } } } (irpf en %). El neto es
// obligatorio; el bruto es opcional y sirve para saber dónde está la
// diferencia: si el bruto coincide pero el neto no, la diferencia está en
// las deducciones (IRPF, Seguridad Social…); si el bruto ya no coincide,
// está en las horas, los pluses o los conceptos.

import { calcPayroll, NO_JOB } from './payroll'
import { entriesBetween } from './periods'

const MONTH_RE = /^\d{4}-\d{2}$/
const round2 = n => Math.round(n * 100) / 100
const num = v => {
  const n = parseFloat(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

export const jobKey = job => job?.id || NO_JOB

/** Margen para considerar que dos importes coinciden: 1 € o el 1 %. */
export const tolerance = amount => Math.max(1, Math.abs(amount || 0) * 0.01)

/** Limpia los datos guardados o de una copia de seguridad. */
export function sanitizePayslips(raw) {
  const out = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [month, byJob] of Object.entries(raw)) {
    if (!MONTH_RE.test(month) || !byJob || typeof byJob !== 'object') continue
    for (const [id, p] of Object.entries(byJob)) {
      const net = num(p?.net)
      if (net === null || net < 0) continue
      const gross = num(p?.gross)
      const irpf = num(p?.irpf)
      out[month] = out[month] || {}
      out[month][id] = {
        net,
        ...(gross !== null && gross >= 0 ? { gross } : {}),
        ...(irpf !== null && irpf >= 0 && irpf <= 100 ? { irpf } : {})
      }
    }
  }
  return out
}

/** Guarda (o borra, con payslip null) la nómina de un mes y perfil. */
export function setPayslip(payslips, month, id, payslip) {
  const next = { ...(payslips || {}) }
  const monthData = { ...(next[month] || {}) }
  if (payslip) monthData[id] = payslip
  else delete monthData[id]
  if (Object.keys(monthData).length) next[month] = monthData
  else delete next[month]
  return next
}

/**
 * Compara lo estimado con lo cobrado.
 * @param {{ gross: number, net: number }} estimated
 * @param {{ net: number, gross?: number }} real
 * @returns {{ net: {estimated, real, diff}, gross: {estimated, real, diff}|null,
 *            status: 'match'|'less'|'more', cause: 'gross'|'deductions'|null }}
 */
export function comparePay(estimated, real) {
  const netDiff = round2(real.net - estimated.net)
  const status = Math.abs(netDiff) <= tolerance(estimated.net) ? 'match' : netDiff < 0 ? 'less' : 'more'
  let gross = null
  let cause = null
  if (real.gross != null) {
    const grossDiff = round2(real.gross - estimated.gross)
    gross = { estimated: estimated.gross, real: real.gross, diff: grossDiff }
    if (status !== 'match') cause = Math.abs(grossDiff) <= tolerance(estimated.gross) ? 'deductions' : 'gross'
  }
  return { net: { estimated: estimated.net, real: real.net, diff: netDiff }, gross, status, cause }
}

/**
 * Filas de comparación de un mes: una por perfil con turnos o con nómina
 * apuntada. `onlyJobId` limita a un perfil (filtro del resumen).
 * @param byJob resultado `byJob` de calcPayroll del mes (con includeMonthly)
 * @returns Array<{ id, job, estimated: {gross, net}, real|null, comparison|null }>
 */
export function monthComparison(byJob, jobs, monthPayslips = {}, onlyJobId = null) {
  const rows = new Map()
  for (const r of byJob || []) {
    rows.set(jobKey(r.job), { id: jobKey(r.job), job: r.job, estimated: { gross: r.gross, net: r.net } })
  }
  for (const id of Object.keys(monthPayslips || {})) {
    if (!rows.has(id)) {
      const job = (jobs || []).find(j => j.id === id) || null
      rows.set(id, { id, job, estimated: { gross: 0, net: 0 } })
    }
  }
  return [...rows.values()]
    .filter(r => !onlyJobId || r.id === onlyJobId)
    .map(r => {
      const real = monthPayslips?.[r.id] || null
      return { ...r, real, comparison: real ? comparePay(r.estimated, real) : null }
    })
}

/**
 * Comparación del año: solo los meses (y perfiles) con nómina apuntada.
 * @returns {{ months: number, estimated: number, real: number, diff: number }}
 */
export function yearComparison(entries, jobs, holidays, year, payslips = {}, onlyJobId = null) {
  let months = 0, estimated = 0, real = 0
  for (let m = 0; m < 12; m++) {
    const key = `${year}-${String(m + 1).padStart(2, '0')}`
    if (!payslips[key]) continue
    const list = entriesBetween(entries, new Date(year, m, 1), new Date(year, m + 1, 1))
    const { byJob } = calcPayroll(list, jobs, holidays, { includeMonthly: true })
    const rows = monthComparison(byJob, jobs, payslips[key], onlyJobId).filter(r => r.real)
    if (!rows.length) continue
    months += 1
    rows.forEach(r => { estimated += r.estimated.net; real += r.real.net })
  }
  return { months, estimated: round2(estimated), real: round2(real), diff: round2(real - estimated) }
}
