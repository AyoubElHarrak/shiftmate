// src/utils/export.js
//
// CSV de turnos pensado para abrirse directamente en Excel en español:
// separador «;», coma decimal, UTF-8 con BOM (para que salgan bien las
// tildes) y saltos de línea CRLF. Con la app en inglés se usa «,» y punto
// decimal, como espera Excel en inglés. Las cabeceras van en el idioma de la app.
//
// Contenido:
//   1. Una fila por turno: fecha, perfil, entrada, salida, horas (total,
//      normales, nocturnas, festivas) e importes (base, pluses, bruto).
//   2. Un resumen por perfil y total: bruto, deducciones y neto.
//
// El CSV del año (generateYearCsv) lleva las mismas filas por turno y, en
// lugar del resumen por perfil, una fila por mes y el total del año.

import { format, parseISO } from 'date-fns'
import { paidShiftMinutes, normalizeShift } from './calculations'
import { calcPayroll, calcJobPayroll, calcYear } from './payroll'
import { jobForShift } from './shifts'
import { t, getLanguage, fmt, capitalize } from '../i18n'

const sep = () => (getLanguage() === 'en' ? ',' : ';')
const EOL = '\r\n'
const BOM = '﻿'

const dec = n => {
  const s = (Math.round((n || 0) * 100) / 100).toFixed(2)
  return getLanguage() === 'en' ? s : s.replace('.', ',')
}

// Escapa un campo de texto. Los que empiezan por = + - @ se prefijan con '
// para que Excel no los interprete como fórmulas.
export function csvField(value) {
  let s = value == null ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  if (/[";,\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`
  return s
}

const line = cells => cells.join(sep())

const sortedShifts = entries => (Array.isArray(entries) ? entries : [])
  .filter(e => e && e.start && e.end)
  .sort((a, b) => parseISO(a.start) - parseISO(b.start))

function shiftLines(list, jobs, holidays) {
  const lines = [line([
    'Fecha', 'Perfil', 'Entrada', 'Salida',
    'Horas', 'Horas normales', 'Horas nocturnas', 'Horas festivas',
    'Base (€)', 'Plus nocturnidad (€)', 'Plus festivos (€)', 'Bruto (€)', 'Descanso (min)', 'Nota'
  ].map(h => csvField(t(h))))]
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
  return lines
}

/**
 * @param {Array} entries turnos
 * @param {Array} jobs perfiles de trabajo
 * @param {string[]} holidays festivos 'yyyy-MM-dd'
 * @param {{ includeMonthly?: boolean }} options true para el CSV mensual
 * @returns {string}
 */
export function generateCsv(entries = [], jobs = [], holidays = [], options = {}) {
  const list  = sortedShifts(entries)
  const lines = shiftLines(list, jobs, holidays)

  // Resumen
  const { byJob, total } = calcPayroll(list, jobs, holidays, options)
  const rows = byJob.length > 1 ? [...byJob, { job: { name: 'TOTAL' }, ...total }] : byJob
  lines.push('')
  lines.push(line([
    'Resumen', 'Horas', 'Bruto por horas (€)', 'Conceptos extra (€)', 'Bruto (€)',
    'IRPF (€)', 'Seguridad Social (€)', 'Otras deducciones (€)',
    'Otros conceptos (€)', 'Neto (€)', 'Horas extra', 'Plus horas extra (€)', 'Pagas extra (€)'
  ].map(h => csvField(t(h)))))
  for (const r of rows) {
    lines.push(line([
      csvField(r.job?.name === 'TOTAL' ? t('TOTAL') : r.job?.name || t('Sin perfil')),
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
      dec(r.pay.overtime),
      dec(r.extraPay)
    ]))
  }

  return BOM + lines.join(EOL) + EOL
}

const monthName = m => capitalize(fmt(new Date(2000, m, 1), 'LLLL'))

/**
 * CSV de un año: filas por turno del año y resumen mes a mes (cada mes con
 * sus importes mensuales fijos), más el total del año.
 */
export function generateYearCsv(entries = [], jobs = [], holidays = [], year) {
  const list  = sortedShifts(entries).filter(e => parseISO(e.start).getFullYear() === year)
  const lines = shiftLines(list, jobs, holidays)

  lines.push('')
  lines.push(line([
    'Mes', 'Horas', 'Horas extra', 'Bruto (€)', 'IRPF (€)', 'Seguridad Social (€)',
    'Otras deducciones (€)', 'Otros conceptos (€)', 'Neto (€)'
  ].map(h => csvField(t(h)))))
  const row = (label, t) => line([
    label, dec(t.hours.total), dec(t.hours.overtime), dec(t.gross),
    dec(t.deductions.irpf), dec(t.deductions.ss), dec(t.deductions.other),
    dec(t.nonTaxable), dec(t.net)
  ])
  Array.from({ length: 12 }, (_, m) => m).forEach(m => {
    const name = monthName(m)
    const inMonth = list.filter(e => parseISO(e.start).getMonth() === m)
    lines.push(row(name, calcPayroll(inMonth, jobs, holidays, { includeMonthly: true, month: m + 1 }).total))
  })
  lines.push(row(t('TOTAL'), calcYear(list, jobs, holidays, year).total))

  return BOM + lines.join(EOL) + EOL
}
