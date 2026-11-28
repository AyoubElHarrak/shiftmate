// src/utils/report.js
//
// Informe mensual para el PDF: primero se arma un modelo con todos los
// textos ya formateados (buildMonthReport) y luego se dibuja:
//   - en el móvil, como HTML que expo-print convierte en PDF (reportHtml)
//   - en la web, directamente con jsPDF (reportPdf.js)
// Así los dos PDF tienen el mismo contenido.

import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { normalizeShift, paidShiftMinutes } from './calculations'
import { calcPayroll, calcJobPayroll } from './payroll'
import { jobForShift } from './shifts'
import { ABSENCE_TYPES, ABSENCE_KEYS } from './absences'
import { monthComparison } from './payslips'

const dec = n => (Math.round((n || 0) * 100) / 100).toFixed(2).replace('.', ',')
// Miles con punto: 1.234,50
const money = n => {
  const [int, frac] = dec(Math.abs(n)).split(',')
  return `${n < 0 ? '-' : ''}${int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${frac} €`
}
const hours = n => `${dec(n)} h`
const capitalize = t => t.charAt(0).toUpperCase() + t.slice(1)

/**
 * @param {object} p
 * @param {Array}  p.entries  turnos del mes (ya filtrados por perfil si toca)
 * @param {Array}  p.jobs
 * @param {string[]} p.holidays
 * @param {Date}   p.monthStart
 * @param {string|null} p.jobId  perfil filtrado o null para todos
 * @param {object} p.absences  { 'yyyy-MM-dd': tipo }
 * @param {object} p.payslips  nóminas reales de todos los meses
 * @param {object|null} p.vacation saldo de vacaciones (vacationBalance)
 * @param {Date}   p.now
 */
export function buildMonthReport({
  entries = [], jobs = [], holidays = [], monthStart, jobId = null,
  absences = {}, payslips = {}, vacation = null, now = new Date()
}) {
  const monthKey = format(monthStart, 'yyyy-MM')
  const list = entries
    .filter(e => e?.start && e?.end)
    .sort((a, b) => parseISO(a.start) - parseISO(b.start))
  const payroll = calcPayroll(list, jobs, holidays, { includeMonthly: true, month: monthStart })
  const t = payroll.total
  const job = jobId ? jobs.find(j => j.id === jobId) : null
  const multiJob = !jobId && jobs.length > 1

  // Turnos
  const shiftRows = list.map(e => {
    const j = jobForShift(e, jobs) || {}
    const [s, en] = normalizeShift(e.start, e.end)
    const m = paidShiftMinutes(e, holidays)
    const { pay } = calcJobPayroll([e], j, holidays)
    return [
      capitalize(format(s, 'EEE dd/MM', { locale: es })),
      ...(multiJob ? [j.name || '-'] : []),
      `${format(s, 'HH:mm')}-${format(en, 'HH:mm')}`,
      dec(m.totalMins / 60),
      dec(m.nightMins / 60),
      dec(m.holidayMins / 60),
      money(pay.total)
    ]
  })
  const shiftColumns = ['Fecha', ...(multiJob ? ['Trabajo'] : []), 'Horario', 'Horas', 'Noct.', 'Fest.', 'Importe']
  const shiftTotal = ['Total', ...(multiJob ? [''] : []), '', dec(t.hours.total), dec(t.hours.night), dec(t.hours.holiday), money(t.pay.total - t.pay.overtime)]

  // Nómina estimada
  const pay = [
    { label: 'Salario base', value: money(t.pay.base) },
    { label: 'Plus nocturnidad', value: money(t.pay.night) },
    { label: 'Plus festivos', value: money(t.pay.holiday) },
    ...(t.pay.overtime > 0 ? [{ label: `Horas extra (${hours(t.hours.overtime)})`, value: money(t.pay.overtime) }] : []),
    ...(t.extras > 0 ? [{ label: 'Conceptos extra', value: money(t.extras) }] : []),
    ...(t.extraPay > 0 ? [{ label: 'Pagas extra', value: money(t.extraPay) }] : []),
    { label: 'Bruto', value: money(t.gross), strong: true },
    { label: 'IRPF', value: money(-t.deductions.irpf) },
    { label: 'Seguridad Social', value: money(-t.deductions.ss) },
    ...(t.deductions.other > 0 ? [{ label: 'Otras deducciones', value: money(-t.deductions.other) }] : []),
    ...(t.nonTaxable > 0 ? [{ label: 'Otros conceptos (no tributan)', value: money(t.nonTaxable) }] : []),
    { label: 'Neto estimado', value: money(t.net), strong: true }
  ]
  if (multiJob && payroll.byJob.length > 1) {
    payroll.byJob.forEach(r => pay.push({ label: `${r.job?.name || 'Sin perfil'} (${hours(r.hours.total)})`, value: `${money(r.net)} neto`, muted: true }))
  }

  // Nómina real
  const slips = monthComparison(payroll.byJob, jobs, payslips[monthKey], jobId).filter(r => r.real)
  const payslip = slips.length ? slips.flatMap(r => {
    const c = r.comparison
    const name = multiJob ? `${r.job?.name || 'Sin perfil'}: ` : ''
    const status = c.status === 'match' ? 'coincide con lo estimado'
      : `${money(Math.abs(c.net.diff))} ${c.status === 'less' ? 'menos' : 'más'} de lo estimado`
    return [
      { label: `${name}Neto cobrado`, value: money(r.real.net), strong: true },
      ...(r.real.gross != null ? [{ label: `${name}Bruto cobrado`, value: money(r.real.gross) }] : []),
      { label: `${name}Diferencia`, value: status, alert: c.status !== 'match' }
    ]
  }) : null

  // Ausencias del mes
  const absenceRows = ABSENCE_KEYS.map(k => {
    const days = Object.keys(absences).filter(d => absences[d] === k && d.startsWith(`${monthKey}-`)).sort()
    if (!days.length) return null
    return {
      label: ABSENCE_TYPES[k].label,
      value: `${days.length} ${days.length === 1 ? 'día' : 'días'} (${days.map(d => Number(d.slice(8))).join(', ')})`
    }
  }).filter(Boolean)
  if (vacation && (absenceRows.length || vacation.used > 0)) {
    absenceRows.push({
      label: `Vacaciones ${vacation.year}`,
      value: `${vacation.used} de ${vacation.allowance} usadas, quedan ${vacation.remaining}`
    })
  }

  return {
    fileName: `shiftmate-mes-${format(monthStart, 'yyyyMM')}.pdf`,
    title: `Resumen de ${format(monthStart, 'MMMM yyyy', { locale: es })}`,
    subtitle: job ? job.name || 'Perfil' : jobs.length > 1 ? 'Todos los trabajos' : (jobs[0]?.name || ''),
    generated: `Generado con ShiftMate el ${format(now, 'dd/MM/yyyy HH:mm')}`,
    kpis: [
      { label: 'Horas', value: hours(t.hours.total) },
      { label: 'Turnos', value: String(list.length) },
      { label: 'Bruto', value: money(t.gross) },
      { label: 'Neto estimado', value: money(t.net) }
    ],
    shifts: { columns: shiftColumns, rows: shiftRows, total: shiftTotal },
    pay,
    payslip,
    absences: absenceRows.length ? absenceRows : null,
    note: 'Importes estimados a partir de los turnos y del perfil de trabajo. No sustituyen a la nómina oficial.'
  }
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

function rowsHtml(rows) {
  return rows.map(r => `<tr class="${r.strong ? 'strong' : ''} ${r.muted ? 'muted' : ''} ${r.alert ? 'alert' : ''}">
    <td>${esc(r.label)}</td><td class="num">${esc(r.value)}</td></tr>`).join('')
}

/** HTML del informe para expo-print (móvil). */
export function reportHtml(r) {
  const numCols = r.shifts.columns.length
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
  @page { size: A4; margin: 16mm 14mm; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #111827; font-size: 11px; }
  h1 { font-size: 22px; margin: 0; color: #4F46E5; }
  .sub { font-size: 13px; margin-top: 2px; }
  .gen { color: #6B7280; font-size: 10px; margin-top: 2px; }
  .kpis { display: flex; gap: 8px; margin: 16px 0; }
  .kpi { flex: 1; background: #EEF2FF; border-radius: 8px; padding: 8px 10px; }
  .kpi b { display: block; font-size: 15px; }
  .kpi span { color: #4B5563; font-size: 10px; }
  h2 { font-size: 13px; margin: 18px 0 6px; color: #312E81; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; background: #EEF0F6; padding: 5px 6px; font-size: 10px; }
  td { padding: 4px 6px; border-bottom: 1px solid #E5E7EB; }
  .num { text-align: right; white-space: nowrap; }
  th.num { text-align: right; }
  tr.total td { font-weight: bold; border-top: 1px solid #9CA3AF; }
  tr.strong td { font-weight: bold; }
  tr.muted td { color: #6B7280; }
  tr.alert td { color: #DC2626; font-weight: bold; }
  .half { width: 60%; }
  .note { color: #6B7280; font-size: 9px; margin-top: 18px; }
  .empty { color: #6B7280; }
</style></head><body>
<h1>${esc(r.title)}</h1>
${r.subtitle ? `<div class="sub">${esc(r.subtitle)}</div>` : ''}
<div class="gen">${esc(r.generated)}</div>
<div class="kpis">${r.kpis.map(k => `<div class="kpi"><b>${esc(k.value)}</b><span>${esc(k.label)}</span></div>`).join('')}</div>
<h2>Turnos</h2>
${r.shifts.rows.length ? `<table>
<tr>${r.shifts.columns.map((c, i) => `<th class="${i >= numCols - 4 ? 'num' : ''}">${esc(c)}</th>`).join('')}</tr>
${r.shifts.rows.map(row => `<tr>${row.map((c, i) => `<td class="${i >= numCols - 4 ? 'num' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}
<tr class="total">${r.shifts.total.map((c, i) => `<td class="${i >= numCols - 4 ? 'num' : ''}">${esc(c)}</td>`).join('')}</tr>
</table>` : '<p class="empty">No hay turnos este mes.</p>'}
<h2>Nómina estimada</h2>
<table class="half">${rowsHtml(r.pay)}</table>
${r.payslip ? `<h2>Nómina real</h2><table class="half">${rowsHtml(r.payslip)}</table>` : ''}
${r.absences ? `<h2>Ausencias</h2><table class="half">${rowsHtml(r.absences)}</table>` : ''}
<p class="note">${esc(r.note)}</p>
</body></html>`
}
