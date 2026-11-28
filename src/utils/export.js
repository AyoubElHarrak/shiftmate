// src/utils/export.js
//
// CSV de turnos pensado para abrirse directamente en Excel en español:
// separador «;», coma decimal, UTF-8 con BOM (para que salgan bien las
// tildes) y saltos de línea CRLF.
//
// Contenido:
//   1. Una fila por turno: fecha, perfil, entrada, salida, horas (total,
//      normales, nocturnas, festivas) e importes (base, pluses, bruto).
//   2. Un resumen por perfil y total: bruto, deducciones y neto.

import { format, parseISO } from 'date-fns'
import { paidShiftMinutes, normalizeShift } from './calculations'
import { calcPayroll, calcJobPayroll } from './payroll'
import { jobForShift } from './shifts'

const SEP = ';'
const EOL = '\r\n'
const BOM = '﻿'

const dec = n => (Math.round((n || 0) * 100) / 100).toFixed(2).replace('.', ',')

// Escapa un campo de texto. Los que empiezan por = + - @ se prefijan con '
// para que Excel no los interprete como fórmulas.
export function csvField(value) {
  let s = value == null ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  if (/[";\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`
  return s
}

const line = cells => cells.join(SEP)

/**
 * @param {Array} entries turnos
 * @param {Array} jobs perfiles de trabajo
 * @param {string[]} holidays festivos 'yyyy-MM-dd'
 * @param {{ includeMonthly?: boolean }} options true para el CSV mensual
 * @returns {string}
 */
export function generateCsv(entries = [], jobs = [], holidays = [], options = {}) {
  const list = (Array.isArray(entries) ? entries : [])
    .filter(e => e && e.start && e.end)
    .sort((a, b) => parseISO(a.start) - parseISO(b.start))

  const lines = [line([
    'Fecha', 'Perfil', 'Entrada', 'Salida',
    'Horas', 'Horas normales', 'Horas nocturnas', 'Horas festivas',
    'Base (€)', 'Plus nocturnidad (€)', 'Plus festivos (€)', 'Bruto (€)', 'Descanso (min)', 'Nota'
  ])]

  for (const e of list) {
    const job = jobForShift(e, jobs) || {}
    const [start, end] = normalizeShift(e.start, e.end)
    const m = paidShiftMinutes(e, holidays)
    const { pay } = calcJobPayroll([e], job, holidays)
    lines.push(line([
      format(start, 'dd/MM/yyyy'),
      csvField(job.name || ''),
      format(start, 'HH:mm'),
      format(end, 'HH:mm'),
      dec(m.totalMins / 60),
      dec(m.normalMins / 60),
      dec(m.nightMins / 60),
      dec(m.holidayMins / 60),
      dec(pay.base),
      dec(pay.night),
      dec(pay.holiday),
      dec(pay.total),
      String(Number(e.breakMinutes) || 0),
      csvField(e.note || '')
    ]))
  }

  // Resumen
  const { byJob, total } = calcPayroll(list, jobs, holidays, options)
  const rows = byJob.length > 1 ? [...byJob, { job: { name: 'TOTAL' }, ...total }] : byJob
  lines.push('')
  lines.push(line([
    'Resumen', 'Horas', 'Bruto por horas (€)', 'Conceptos extra (€)', 'Bruto (€)',
    'IRPF (€)', 'Seguridad Social (€)', 'Otras deducciones (€)',
    'Otros conceptos (€)', 'Neto (€)', 'Horas extra', 'Plus horas extra (€)'
  ]))
  for (const r of rows) {
    lines.push(line([
      csvField(r.job?.name || 'Sin perfil'),
      dec(r.hours.total),
      dec(r.pay.total),
      dec(r.extras),
      dec(r.gross),
      dec(r.deductions.irpf),
      dec(r.deductions.ss),
      dec(r.deductions.other),
      dec(r.nonTaxable),
      dec(r.net),
      dec(r.hours.overtime),
      dec(r.pay.overtime)
    ]))
  }

  return BOM + lines.join(EOL) + EOL
}
