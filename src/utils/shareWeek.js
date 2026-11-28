// src/utils/shareWeek.js
//
// Texto con los turnos de una semana (lunes a domingo) para mandarlo a un
// compañero, la pareja o la familia: turnos trabajados y planificados,
// vacaciones, bajas y días libres. No incluye importes: solo horarios.
// Se comparte con el menú del teléfono; si no hay, se copia al portapapeles.

import { Platform, Share } from 'react-native'
import { addDays, format, parseISO, startOfWeek } from 'date-fns'
import { shiftsOnDay, jobForShift } from './shifts'
import { ABSENCE_TYPES } from './absences'
import { t, fmt, capitalize } from '../i18n'

const hhmm = iso => format(parseISO(iso), 'HH:mm')

/**
 * @param {Date|string} day  cualquier día de la semana
 * @param {{ entries, planned, jobs, absences, showJob }} data
 */
export function weekText(day, { entries = [], planned = [], jobs = [], absences = {}, showJob = jobs.length > 1 } = {}) {
  const monday = startOfWeek(typeof day === 'string' ? parseISO(day) : day, { weekStartsOn: 1 })
  const sunday = addDays(monday, 6)
  const lines = [t('Mis turnos del {from} al {to}', { from: fmt(monday, 'd MMM'), to: fmt(sunday, 'd MMM') }), '']
  for (let i = 0; i < 7; i++) {
    const d = addDays(monday, i)
    const key = format(d, 'yyyy-MM-dd')
    const shifts = [...shiftsOnDay(entries, d), ...shiftsOnDay(planned, d)]
      .sort((a, b) => a.start.localeCompare(b.start))
    let what
    if (shifts.length) {
      what = shifts.map(s => {
        const job = showJob ? jobForShift(s, jobs)?.name : ''
        return `${hhmm(s.start)}–${hhmm(s.end)}${job ? ` (${job})` : ''}`
      }).join(', ')
    } else if (absences[key] && ABSENCE_TYPES[absences[key]]) {
      what = t(ABSENCE_TYPES[absences[key]].label)
    } else {
      what = t('Libre')
    }
    lines.push(`${capitalize(fmt(d, 'EEE d'))}: ${what}`)
  }
  lines.push('', t('Enviado con ShiftMate'))
  return lines.join('\n')
}

/**
 * Abre el menú de compartir con el texto. Devuelve 'shared', 'copied' o
 * 'cancelled'; lanza un error si no se pudo ni compartir ni copiar.
 */
export async function shareText(text) {
  if (Platform.OS === 'web') {
    const nav = typeof navigator !== 'undefined' ? navigator : null
    if (nav?.share) {
      try {
        await nav.share({ text })
        return 'shared'
      } catch (e) {
        if (e?.name === 'AbortError') return 'cancelled'
      }
    }
    if (nav?.clipboard?.writeText) {
      await nav.clipboard.writeText(text)
      return 'copied'
    }
    throw new Error('no-share')
  }
  const r = await Share.share({ message: text })
  return r.action === Share.dismissedAction ? 'cancelled' : 'shared'
}
