// src/utils/expenses.js
//
// Calculadora de gastos del perfil (botón junto a «Otros conceptos»).
//
// Calcula cuánto te tiene que pagar la empresa al mes por:
//   km       kilometraje con tu coche: km por día × días × €/km
//   dieta    media dieta (sin dormir fuera) o completa (durmiendo fuera)
//   parking  parking y peajes que pagas tú
//   gasto    comidas u otros gastos que adelantas y te tienen que devolver
//
// Hacienda no cobra IRPF (ni hay cotización) hasta ciertos límites. Lo que
// pasa del límite sí tributa: la calculadora lo separa para que vaya a
// «Conceptos extra» (tributan) y el resto a «Otros conceptos» (no tributan).
//
// Límites (aproximados, vigentes en 2026; compruébalos con tu nómina):
//   kilometraje           0,26 €/km   (Orden HFP/792/2023)
//   dieta sin pernoctar  26,67 €/día  (art. 9 Reglamento IRPF, en España)
//   dieta con pernoctar  53,34 €/día  (sin contar el hotel, exento si se justifica)
//   parking, peajes y gastos adelantados: exentos si se justifican con factura.

import { parseISO, format } from 'date-fns'
import { jobForShift } from './shifts'

export const LIMITS_YEAR = 2026
export const KM_RATE_LIMIT = 0.26
export const DIET_LIMITS = { media: 26.67, completa: 53.34 }
export const DEFAULT_DAYS = 20

export const EXPENSE_TYPES = ['km', 'dieta', 'parking', 'gasto']

const round2 = n => Math.round(n * 100) / 100
const num = v => {
  const n = parseFloat(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : 0
}

/**
 * Calcula el importe mensual de un gasto.
 * @param {'km'|'dieta'|'parking'|'gasto'} type
 * @param {object} input  km: { km, days, rate }; dieta: { kind, amount, days };
 *                        parking y gasto: { amount, times }
 * @returns {{ total, exempt, taxable, limit? }} € al mes; `limit` es el límite
 *          exento por unidad (km o día) cuando lo hay.
 */
export function calcExpense(type, input = {}) {
  if (type === 'km') {
    const km = num(input.km) * num(input.days)
    const rate = num(input.rate)
    const total = round2(km * rate)
    const exempt = round2(km * Math.min(rate, KM_RATE_LIMIT))
    return { total, exempt, taxable: round2(total - exempt), limit: KM_RATE_LIMIT }
  }
  if (type === 'dieta') {
    const limit = DIET_LIMITS[input.kind] ?? DIET_LIMITS.media
    const days = num(input.days)
    const amount = num(input.amount)
    const total = round2(days * amount)
    const exempt = round2(days * Math.min(amount, limit))
    return { total, exempt, taxable: round2(total - exempt), limit }
  }
  // parking, peajes y gastos adelantados: se devuelve lo que pagaste
  const total = round2(num(input.amount) * num(input.times))
  return { total, exempt: total, taxable: 0 }
}

/**
 * Días distintos que has trabajado al mes en un perfil, de media en los
 * últimos 3 meses con turnos (para rellenar «días al mes»). Sin turnos, 20.
 */
export function workDaysPerMonth(entries, jobs, jobId, now = new Date()) {
  const byMonth = {}
  for (const e of Array.isArray(entries) ? entries : []) {
    if (!e?.start) continue
    if (jobId && jobForShift(e, jobs)?.id !== jobId) continue
    const d = parseISO(e.start)
    if (Number.isNaN(d.getTime()) || d > now) continue
    const month = format(d, 'yyyy-MM')
    ;(byMonth[month] = byMonth[month] || new Set()).add(format(d, 'yyyy-MM-dd'))
  }
  const last = Object.keys(byMonth).sort().slice(-3)
  if (!last.length) return DEFAULT_DAYS
  return Math.round(last.reduce((s, m) => s + byMonth[m].size, 0) / last.length)
}

/**
 * Añade el resultado a las listas del perfil (valores del formulario):
 * lo exento a `otherConcepts` y lo que pasa del límite a `earningsExtras`.
 * @param {{ otherConcepts, earningsExtras }} values
 * @param {{ exempt, taxable }} result
 * @param {string} description         texto para la parte exenta
 * @param {string} taxableDescription  texto para la parte que tributa
 */
export function addExpenseToConcepts(values, result, description, taxableDescription) {
  const str = n => String(round2(n))
  const otherConcepts = [...(values.otherConcepts || [])]
  const earningsExtras = [...(values.earningsExtras || [])]
  if (result.exempt > 0) otherConcepts.push({ description, amount: str(result.exempt) })
  if (result.taxable > 0) earningsExtras.push({ description: taxableDescription, amount: str(result.taxable) })
  return { ...values, otherConcepts, earningsExtras }
}
