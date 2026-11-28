// src/utils/reminders.js
//
// Aviso para fichar dentro de la app (sin notificaciones del sistema): a
// partir de los turnos planificados, avisa cuando falta poco para empezar
// uno y aún no has fichado, o cuando ya debería haber terminado el turno que
// estás fichando.

import { parseISO } from 'date-fns'

export const DEFAULT_REMINDER = { enabled: true, minutesBefore: 10 }
export const REMINDER_MINUTES = [5, 10, 15, 30]

export function reminderConfig(settings = {}) {
  const r = settings?.reminder || {}
  return {
    enabled: r.enabled !== false,
    minutesBefore: REMINDER_MINUTES.includes(r.minutesBefore) ? r.minutesBefore : DEFAULT_REMINDER.minutesBefore
  }
}

/**
 * @returns {null | { type: 'clock-in', shift, minutes } | { type: 'clock-out', shift, minutes }}
 *   minutes: para 'clock-in', minutos hasta la entrada (negativo si ya pasó);
 *   para 'clock-out', minutos desde la salida prevista.
 */
export function clockReminder({ planned = [], activeShift = null, now = new Date(), settings = {}, dismissed = [] }) {
  const cfg = reminderConfig(settings)
  if (!cfg.enabled) return null
  const skip = new Set(dismissed)
  const mins = (a, b) => Math.round((a - b) / 60000)
  const sorted = [...planned].filter(p => !skip.has(p.id)).sort((a, b) => a.start.localeCompare(b.start))

  if (activeShift) {
    const started = parseISO(activeShift.start)
    // El planificado que corresponde al fichaje en curso, si ya debía haber acabado
    const shift = sorted.find(p => {
      const s = parseISO(p.start), e = parseISO(p.end)
      return e > started && s < now && mins(now, e) >= 5
    })
    return shift ? { type: 'clock-out', shift, minutes: mins(now, parseISO(shift.end)) } : null
  }

  const shift = sorted.find(p => {
    const s = parseISO(p.start), e = parseISO(p.end)
    return now >= new Date(s.getTime() - cfg.minutesBefore * 60000) && now < e
  })
  return shift ? { type: 'clock-in', shift, minutes: mins(parseISO(shift.start), now) } : null
}
