// src/utils/calculations.js

import { parseISO, differenceInMinutes, isWithinInterval, addDays, max, min, format, startOfDay, endOfDay } from 'date-fns'

export function splitNightMinutes(startIso, endIso) {
  let start = parseISO(startIso)
  let end   = parseISO(endIso)
  if (end <= start) end = addDays(end, 1)

  const totalMins = differenceInMinutes(end, start)

  // ventana nocturna: 22:00–24:00 y 00:00–06:00
  const n1start = new Date(start); n1start.setHours(22,0,0)
  const n1end   = new Date(start); n1end.setHours(24,0,0)
  const n2start = new Date(start); n2start.setHours(0,0,0)
  const n2end   = new Date(start); n2end.setHours(6,0,0)

  const night1 = isWithinInterval(start, { start: n1start, end: n1end })
    ? differenceInMinutes(min(end, n1end), max(start, n1start))
    : 0
  const night2 = isWithinInterval(end, { start: n2start, end: n2end })
    ? differenceInMinutes(min(end, n2end), max(start, n2start))
    : 0

  const nightMins = Math.max(0, night1) + Math.max(0, night2)
  return { totalMins, nightMins, normalMins: totalMins - nightMins }
}

export function calcHolidayMinutes(startIso, endIso, holidays = []) {
  // siempre protegemos holidays
  const hols = Array.isArray(holidays) ? holidays : []
  const { totalMins } = splitNightMinutes(startIso, endIso)
  const day = format(parseISO(startIso), 'yyyy-MM-dd')

  if (day !== format(parseISO(endIso), 'yyyy-MM-dd')) {
    // fragmentar registro en dos días
    const mid   = new Date(parseISO(startIso)); mid.setHours(24,0,0,0)
    const mins1 = calcHolidayMinutes(startIso, mid.toISOString(), hols)
    const mins2 = calcHolidayMinutes(mid.toISOString(), endIso, hols)
    return mins1 + mins2
  }

  return hols.includes(day) ? totalMins : 0
}

export function calcSummary(entries = [], config = {}, holidays = []) {
  const hols = Array.isArray(holidays) ? holidays : []
  let totalNormal  = 0
  let totalNight   = 0
  let totalHoliday = 0

  // protegemos entries, debe ser array
  (Array.isArray(entries) ? entries : []).forEach(e => {
    const { normalMins, nightMins } = splitNightMinutes(e.start, e.end)
    const holidayMins = calcHolidayMinutes(e.start, e.end, hols)
    totalNight   += nightMins
    totalHoliday += holidayMins
    totalNormal  += normalMins - holidayMins
  })

  const toHrs = m => Math.round((m/60)*100)/100
  const hNorm = toHrs(totalNormal),
        hNoc  = toHrs(totalNight),
        hHol  = toHrs(totalHoliday)

  const payNorm = hNorm * (config.hourlyRate        || 0)
  const payNoc  = hNoc  * (config.extraNightRate    || 0)
  const payHol  = hHol  * (config.extraHolidayRate  || 0)
  const total   = Math.round((payNorm + payNoc + payHol)*100)/100

  return {
    hours: { normal: hNorm, night: hNoc, holiday: hHol },
    pay:   { normal: payNorm, night: payNoc, holiday: payHol, total }
  }
}
