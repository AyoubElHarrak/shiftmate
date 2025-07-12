// src/utils/calculations.js

import { differenceInMinutes } from 'date-fns'

/**
 * Calcula los minutos trabajados en una entrada,
 * ajustando si la hora de fin es anterior o igual a la de inicio
 * (pasa al día siguiente).
 */
export function calcEntryMinutes(entry) {
  const st = new Date(entry.start)
  let en = new Date(entry.end)
  if (en <= st) {
    // si cruza medianoche, sumar 24h
    en = new Date(en.getTime() + 24 * 3600 * 1000)
  }
  return differenceInMinutes(en, st)
}

/**
 * Suma los minutos de todas las entradas cuya fecha de inicio
 * cae en [start, endExclusive).
 */
export function calcTotalMinutesBetween(entries, start, endExclusive) {
  return entries
    .filter(e => {
      const d = new Date(e.start)
      return d >= start && d < endExclusive
    })
    .reduce((sum, e) => sum + calcEntryMinutes(e), 0)
}

/**
 * Convierte los minutos totales de un intervalo a horas
 * con dos decimales.
 */
export function calcHoursBetween(entries, start, endExclusive) {
  const mins = calcTotalMinutesBetween(entries, start, endExclusive)
  return Math.round((mins / 60) * 100) / 100
}

/**
 * Calcula el importe de un intervalo: horas * tarifa,
 * redondeado a dos decimales.
 */
export function calcPayBetween(entries, start, endExclusive, rate) {
  const hours = calcHoursBetween(entries, start, endExclusive)
  return Math.round(hours * rate * 100) / 100
}
