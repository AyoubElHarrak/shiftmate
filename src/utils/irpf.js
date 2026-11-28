// src/utils/irpf.js
//
// IRPF calculado de verdad: el % de retención que debería aplicarte tu
// empresa según tu situación, con el método de Hacienda:
//
//   1. Retribución anual (R): el bruto que vas a cobrar en el año.
//   2. Rendimiento neto = R − Seguridad Social.
//   3. Base = rendimiento neto − reducción por rendimientos del trabajo
//      − 2.000 € de otros gastos (+ más si tienes discapacidad).
//   4. Mínimo personal y familiar: tú (edad, discapacidad), hijos y
//      ascendientes a tu cargo.
//   5. Cuota = escala(base) − escala(mínimo), con el límite del 43 % para
//      sueldos bajos.
//   6. Tipo = cuota / R; −2 puntos con hipoteca de antes de 2013; mínimo del
//      2 % en contratos de menos de un año. Si R no llega al límite para
//      retener, el tipo es 0.
//
// Es una estimación que orienta: no sustituye a la declaración de la renta.
// Las tablas de cada año están en src/data/irpf.js.

import { irpfTables } from '../data/irpf'
import { calcPayroll, extraPayConfig } from './payroll'
import { entriesBetween } from './periods'
import { jobForShift } from './shifts'

const round2 = n => Math.round(n * 100) / 100
const num = v => {
  const n = parseFloat(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

export const FORAL_REGIONS = ['ES-PV', 'ES-NC']

/** Perfil fiscal guardado, con valores por defecto. */
export function taxProfile(settings = {}) {
  const p = settings.taxProfile || {}
  const list = v => (Array.isArray(v) ? v : [])
  return {
    situation: [1, 2, 3].includes(p.situation) ? p.situation : 3,
    birthYear: Number(p.birthYear) || null,
    disability: ['none', '33', '65'].includes(p.disability) ? p.disability : 'none',
    assistance: !!p.assistance,
    children: list(p.children).map(c => ({ birthYear: Number(c?.birthYear) || null })),
    childrenFull: !!p.childrenFull,
    ascendants65: Math.max(0, parseInt(p.ascendants65, 10) || 0),
    ascendants75: Math.max(0, parseInt(p.ascendants75, 10) || 0),
    contract: p.contract === 'temporal' ? 'temporal' : 'indefinido',
    mortgage: !!p.mortgage,
    saved: !!settings.taxProfile
  }
}

/** Escala de retenciones aplicada a un importe. */
export function applyScale(amount, scale) {
  let rest = Math.max(0, amount), prev = 0, tax = 0
  for (const [upTo, rate] of scale) {
    if (rest <= 0) break
    const chunk = Math.min(rest, upTo - prev)
    tax += chunk * rate / 100
    rest -= chunk
    prev = upTo
  }
  return tax
}

/** Reducción por obtención de rendimientos del trabajo (art. 20 LIRPF). */
export function workReduction(netIncome, tb) {
  const r = tb.workReduction
  if (netIncome <= r.from) return r.full
  if (netIncome <= r.mid) return r.full - r.slope1 * (netIncome - r.from)
  if (netIncome <= r.to) return r.midAmount - r.slope2 * (netIncome - r.mid)
  return 0
}

// Hijos que cuentan: menores de 25 años a final de año
const countedChildren = (profile, year) =>
  profile.children.filter(c => !c.birthYear || year - c.birthYear < 25)

/** Mínimo personal y familiar. */
export function familyMinimum(profile, year, tb) {
  let min = tb.personal.base
  const age = profile.birthYear ? year - profile.birthYear : null
  if (age !== null && age > 65) min += tb.personal.over65
  if (age !== null && age > 75) min += tb.personal.over75
  if (profile.disability === '33') min += tb.disability[33]
  if (profile.disability === '65') min += tb.disability[65]
  if (profile.disability !== 'none' && profile.assistance) min += tb.disability.assistance

  // Hijos, del mayor al menor; a medias con el otro progenitor salvo «por entero»
  const kids = countedChildren(profile, year)
    .slice().sort((a, b) => (a.birthYear || 0) - (b.birthYear || 0))
  let kidsMin = 0
  kids.forEach((c, i) => {
    kidsMin += tb.descendants[Math.min(i, tb.descendants.length - 1)]
    if (c.birthYear && year - c.birthYear < 3) kidsMin += tb.under3
  })
  min += profile.childrenFull ? kidsMin : kidsMin / 2

  // ascendants65: de 65 a 75 años; ascendants75: más de 75
  min += (profile.ascendants65 + profile.ascendants75) * tb.ascendant.over65 + profile.ascendants75 * tb.ascendant.over75
  return min
}

/**
 * Tipo de retención.
 * @param {{ annualGross, ssRate?, profile, year }} input
 * @returns {{ rate, annualGross, ss, base, minimum, quota, exempt, limit, year, tablesYear, review }}
 */
export function withholdingRate({ annualGross, ssRate, profile, year }) {
  const tb = irpfTables(year)
  const R = Math.max(0, num(annualGross))
  const ssPct = num(ssRate) || tb.defaultSS[profile.contract]
  const ss = R * ssPct / 100
  const kids = countedChildren(profile, year).length
  const row = tb.exclusion[profile.situation === 1 && kids === 0 ? 3 : profile.situation]
  const limit = row[Math.min(kids, 2)] ?? row[1]
  const result = { annualGross: round2(R), ss: round2(ss), limit, year, tablesYear: tb.year, review: tb.review }

  if (R <= limit) return { ...result, rate: 0, base: 0, minimum: 0, quota: 0, exempt: true }

  const netIncome = R - ss
  let expenses = tb.otherExpenses
  if (profile.disability === '33') expenses += tb.disabledWorkerExpenses[33]
  if (profile.disability === '65') expenses += tb.disabledWorkerExpenses[65]
  expenses = Math.min(expenses, netIncome)
  const many = kids > 2 ? tb.manyChildrenReduction : 0
  const base = Math.max(0, netIncome - workReduction(netIncome, tb) - expenses - many)
  const minimum = familyMinimum(profile, year, tb)
  let quota = Math.max(0, applyScale(base, tb.scale) - applyScale(Math.min(minimum, base), tb.scale))
  if (R <= tb.capUntil) quota = Math.min(quota, (R - limit) * tb.capRate / 100)

  let rate = R ? Math.round(quota / R * 10000) / 100 : 0
  if (profile.mortgage && R < tb.mortgage.until) rate = Math.max(0, rate - tb.mortgage.points)
  if (profile.contract === 'temporal') rate = Math.max(rate, tb.tempMinRate)
  return { ...result, rate: round2(rate), base: round2(base), minimum: round2(minimum), quota: round2(quota), exempt: false }
}

/**
 * Bruto anual previsto de un perfil: el que pongas en el perfil o, si no,
 * la media de los meses ya terminados (últimos 12) × 12 más las pagas extra.
 * Sin meses trabajados: jornada de contrato × salario base.
 */
export function annualGrossEstimate(entries, job, jobs, holidays = [], now = new Date()) {
  const manual = num(job?.annualGross)
  if (manual > 0) return { amount: round2(manual), source: 'manual', months: 0 }
  const pays = extraPayConfig(job)
  const extraYear = pays.count * pays.amount
  const mine = (entries || []).filter(e => jobForShift(e, jobs)?.id === job.id)
  const months = []
  for (let i = 1; i <= 12; i++) {
    const from = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const to = new Date(now.getFullYear(), now.getMonth() - i + 1, 1)
    const list = entriesBetween(mine, from, to)
    if (!list.length) continue
    const p = calcPayroll(list, [job], holidays, { includeMonthly: true, month: from.getMonth() + 1 }).total
    months.push(p.gross - p.extraPay)
  }
  if (months.length) {
    const avg = months.reduce((s, v) => s + v, 0) / months.length
    return { amount: round2(avg * 12 + extraYear), source: 'shifts', months: months.length }
  }
  const extras = (job.earningsExtras || []).reduce((s, c) => s + num(c.amount), 0)
  const contract = num(job.contractHours) * num(job.hourlyRate) * 52 + extras * 12 + extraYear
  return { amount: round2(contract), source: contract ? 'contract' : 'none', months: 0 }
}

/**
 * Perfiles con el IRPF automático ya calculado: irpfReduction pasa a ser el
 * tipo calculado y se añade irpfAuto con el detalle. Los demás no cambian.
 */
export function applyAutoIrpf(jobs, { entries = [], holidays = [], settings = {}, now = new Date() } = {}) {
  if (!jobs.some(j => j.irpfMode === 'auto')) return jobs
  const profile = taxProfile(settings)
  const foral = FORAL_REGIONS.includes(settings.region)
  return jobs.map(job => {
    if (job.irpfMode !== 'auto') return job
    const est = annualGrossEstimate(entries, job, jobs, holidays, now)
    const r = withholdingRate({ annualGross: est.amount, ssRate: job.socialSecurityReduction, profile, year: now.getFullYear() })
    return { ...job, irpfReduction: r.rate, irpfAuto: { ...r, source: est.source, months: est.months, foral } }
  })
}

/**
 * Compara el % de IRPF de la nómina real con el calculado.
 * @returns {null | { status: 'ok'|'low'|'high', diff, yearly }}
 *   low: te retienen menos (te tocará pagar); high: de más (te devolverán).
 */
export function compareWithholding(realRate, calcRate, annualGross, margin = 1) {
  if (realRate == null || calcRate == null) return null
  const diff = round2(num(realRate) - num(calcRate))
  const yearly = round2(Math.abs(diff) * num(annualGross) / 100)
  if (Math.abs(diff) < margin) return { status: 'ok', diff, yearly }
  return { status: diff < 0 ? 'low' : 'high', diff, yearly }
}
