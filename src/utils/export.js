// src/utils/export.js

import { format, differenceInMinutes } from 'date-fns'

/**
 * Genera un CSV a partir de entradas y perfiles de trabajo.
 * @param {Array<{ start: string, end: string, jobId?: string }>} entries
 * @param {Array<{ id: string, name: string, baseRate: number, extras?: object }>} jobs
 * @returns {string} Contenido CSV
 */
export function generateCsv(entries, jobs) {
  // Cabecera
  const header = ['Fecha', 'Entrada', 'Salida', 'Duración (h)', 'Trabajo', 'Total (€)']
  const lines = [header.join(',')]

  entries.forEach(entry => {
    const start = new Date(entry.start)
    let end = new Date(entry.end)
    // Ajuste si cruza días
    if (end <= start) {
      end = new Date(end.getTime() + 24 * 3600 * 1000)
    }
    const durationH = (differenceInMinutes(end, start) / 60).toFixed(2)
    // Buscar nombre y tarifa
    const job = jobs.find(j => j.id === entry.jobId) || {}
    const jobName = job.name || ''
    const pay = job.baseRate ? (job.baseRate * durationH).toFixed(2) : ''

    const dateStr = format(start, 'yyyy-MM-dd')
    const startStr = format(start, 'HH:mm')
    const endStr = format(end, 'HH:mm')

    const row = [dateStr, startStr, endStr, durationH, jobName, pay]
    lines.push(row.join(','))
  })

  return lines.join('\n')
}
