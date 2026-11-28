// src/utils/ics.js
//
// Exportar turnos al calendario del teléfono: un archivo .ics (iCalendar,
// RFC 5545) con un evento por turno. Las horas van en UTC, así que se ven
// bien en cualquier zona horaria. Cada turno tiene un UID fijo: si se
// importa otra vez, el calendario actualiza los eventos en vez de duplicarlos.

import { parseISO, addMonths, startOfDay } from 'date-fns'
import { normalizeShift } from './calculations'
import { jobForShift, shiftHours } from './shifts'

const pad = n => String(n).padStart(2, '0')
/** Fecha en formato iCalendar UTC: 20261128T080000Z */
export const icsDate = d =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`

/** Escapa un texto para iCalendar. */
export const icsText = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** Corta las líneas largas (máx. 75 octetos; seguimos con un espacio). */
export function foldLine(line) {
  const out = []
  let cur = '', bytes = 0
  for (const ch of line) {
    const c = ch.codePointAt(0)
    const b = c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4
    if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0 }
    cur += ch
    bytes += b
  }
  out.push(cur)
  return out.join('\r\n ')
}

/**
 * Turnos a exportar según el rango elegido.
 * @param {'month'|'next'|'all'} range  mes visible, próximos 3 meses o todo
 */
export function shiftsForIcs({ entries = [], planned = [], range = 'next', month, now = new Date(), includePlanned = true }) {
  const all = [...entries, ...(includePlanned ? planned.map(p => ({ ...p, planned: true })) : [])]
    .filter(s => s?.start && s?.end)
  let from = null, to = null
  if (range === 'month' && month) { from = new Date(month.getFullYear(), month.getMonth(), 1); to = addMonths(from, 1) }
  if (range === 'next') { from = startOfDay(now); to = addMonths(from, 3) }
  return all
    .filter(s => { const d = parseISO(s.start); return (!from || d >= from) && (!to || d < to) })
    .sort((a, b) => a.start.localeCompare(b.start))
}

/** Archivo .ics con los turnos. */
export function buildIcs(shifts, jobs = [], { now = new Date(), labels = {} } = {}) {
  const L = { shift: 'Turno', planned: 'planificado', hours: 'h', calendar: 'ShiftMate', ...labels }
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ShiftMate//Turnos//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${icsText(L.calendar)}`
  ]
  for (const s of shifts) {
    const [st, en] = normalizeShift(s.start, s.end)
    const job = jobForShift(s, jobs)
    const title = `${job?.name || L.shift}${s.planned ? ` (${L.planned})` : ''}`
    const h = Math.round(shiftHours(s) * 100) / 100
    const desc = [`${String(h).replace('.', ',')} ${L.hours}`, s.note].filter(Boolean).join('\n')
    lines.push(
      'BEGIN:VEVENT',
      `UID:${icsText(s.id || `${s.start}-${s.end}`)}@shiftmate`,
      `DTSTAMP:${icsDate(now)}`,
      `DTSTART:${icsDate(st)}`,
      `DTEND:${icsDate(en)}`,
      `SUMMARY:${icsText(title)}`,
      `DESCRIPTION:${icsText(desc)}`,
      ...(s.planned ? ['STATUS:TENTATIVE'] : []),
      'END:VEVENT'
    )
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}
