// src/utils/backup.js
//
// Copia de seguridad en JSON de todos los datos de la app: turnos,
// perfiles, ajustes (comunidad, festivos locales, objetivo, vacaciones…) y
// ausencias marcadas en el calendario y nóminas reales apuntadas. Los
// festivos descargados no se incluyen: se vuelven a descargar.

import { migrateEntries } from '../context/AppContext'
import { sanitizeAbsences } from './absences'
import { sanitizePayslips } from './payslips'
import { sanitizePlanned } from './planned'
import { sanitizeSwaps } from './swaps'

export const BACKUP_APP = 'shiftmate'
export const BACKUP_VERSION = 1

export function buildBackup({ entries = [], jobs = [], settings = {}, absences = {}, payslips = {}, planned = [], swaps = [] }, now = new Date()) {
  return JSON.stringify({
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    entries,
    jobs,
    settings,
    absences,
    payslips,
    planned,
    swaps
  }, null, 2)
}

const isObj = v => v && typeof v === 'object' && !Array.isArray(v)
const isIso = v => typeof v === 'string' && !Number.isNaN(Date.parse(v))

/**
 * Lee y valida una copia. No lanza errores.
 * @returns {{ ok: true, data: { entries, jobs, settings, exportedAt } } | { ok: false, error: string }}
 */
export function parseBackup(text) {
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'El archivo no es una copia válida (JSON incorrecto).' }
  }
  if (!isObj(raw) || raw.app !== BACKUP_APP) {
    return { ok: false, error: 'El archivo no es una copia de ShiftMate.' }
  }
  if (typeof raw.version !== 'number' || raw.version > BACKUP_VERSION) {
    return { ok: false, error: 'La copia es de una versión más nueva de la app. Actualiza ShiftMate.' }
  }
  if (!Array.isArray(raw.entries) || !Array.isArray(raw.jobs)) {
    return { ok: false, error: 'A la copia le faltan los turnos o los perfiles.' }
  }

  const entries = migrateEntries(raw.entries.filter(e => isObj(e) && isIso(e.start) && isIso(e.end)))
  const jobs = raw.jobs.filter(j => isObj(j) && typeof j.id === 'string' && j.id)
  const s = isObj(raw.settings) ? raw.settings : {}
  const settings = {
    region: typeof s.region === 'string' ? s.region : null,
    customHolidays: Array.isArray(s.customHolidays)
      ? s.customHolidays.filter(h => isObj(h) && /^\d{4}-\d{2}-\d{2}$/.test(h.date))
      : [],
    ...(isObj(s.monthlyGoal) ? { monthlyGoal: s.monthlyGoal } : {}),
    ...(isObj(s.vacation) ? { vacation: s.vacation } : {}),
    ...(isObj(s.roster) ? { roster: s.roster } : {}),
    ...(isObj(s.reminder) ? { reminder: s.reminder } : {}),
    ...(isObj(s.taxProfile) ? { taxProfile: s.taxProfile } : {}),
    ...(isObj(s.workLimits) ? { workLimits: s.workLimits } : {}),
    ...(isObj(s.a11y) ? { a11y: s.a11y } : {}),
    ...(isObj(s.jobStartDates) ? { jobStartDates: s.jobStartDates } : {}),
    ...(typeof s.hideMoney === 'boolean' ? { hideMoney: s.hideMoney } : {}),
    ...(typeof s.language === 'string' ? { language: s.language } : {})
  }
  const absences = sanitizeAbsences(raw.absences)
  const payslips = sanitizePayslips(raw.payslips)
  const planned = migrateEntries(sanitizePlanned(raw.planned))
  const swaps = sanitizeSwaps(raw.swaps)
  return { ok: true, data: { entries, jobs, settings, absences, payslips, planned, swaps, exportedAt: raw.exportedAt || null } }
}
