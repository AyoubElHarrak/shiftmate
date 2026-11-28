// src/utils/reportPdf.js
//
// Dibuja el informe mensual (modelo de buildMonthReport) en un PDF A4 con
// jsPDF. Se usa en la versión web, donde expo-print no puede crear archivos.

import { jsPDF } from 'jspdf'

const C = {
  primary: [79, 70, 229],
  dark:    [49, 46, 129],
  text:    [17, 24, 39],
  muted:   [107, 114, 128],
  soft:    [75, 85, 99],
  kpiBg:   [238, 242, 255],
  headBg:  [238, 240, 246],
  line:    [229, 231, 235],
  error:   [220, 38, 38]
}

const PAGE_H = 297
const M = 14            // margen
const W = 210 - 2 * M   // ancho útil

// Helvetica de jsPDF solo trae los caracteres de Windows-1252
const clean = s => String(s ?? '').replace(/[−–—]/g, '-').replace(/[^\x20-\x7E -ÿ€]/g, '')

/** @returns {jsPDF} */
export function renderReportPdf(r) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  let y = M + 4

  const color = c => doc.setTextColor(...c)
  const text = (s, x, yy, opts) => doc.text(clean(s), x, yy, opts)
  const ensure = h => {
    if (y + h > PAGE_H - M) { doc.addPage(); y = M + 4; return true }
    return false
  }

  // Cabecera
  doc.setFont('helvetica', 'bold'); doc.setFontSize(20); color(C.primary)
  text(r.title.charAt(0).toUpperCase() + r.title.slice(1), M, y + 3)
  y += 10
  doc.setFont('helvetica', 'normal')
  if (r.subtitle) { doc.setFontSize(12); color(C.text); text(r.subtitle, M, y); y += 5.5 }
  doc.setFontSize(9); color(C.muted); text(r.generated, M, y); y += 7

  // Cifras clave
  const gap = 3, kw = (W - gap * (r.kpis.length - 1)) / r.kpis.length
  r.kpis.forEach((k, i) => {
    const x = M + i * (kw + gap)
    doc.setFillColor(...C.kpiBg); doc.roundedRect(x, y, kw, 16, 2, 2, 'F')
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); color(C.text); text(k.value, x + 3.5, y + 7)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); color(C.soft); text(k.label, x + 3.5, y + 12.5)
  })
  y += 24

  const heading = s => {
    ensure(14)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); color(C.dark); text(s, M, y)
    y += 4
  }

  // Tabla de turnos: la fecha y el trabajo a la izquierda, números a la derecha
  heading(r.labels.shifts)
  const cols = r.shifts.columns
  const nNum = 4 // Horas, Noct., Fest., Importe
  const widths = cols.length === 7 ? [24, 38, 28, 18, 18, 18, 38] : [30, 34, 24, 24, 24, 46]
  const scale = W / widths.reduce((a, b) => a + b, 0)
  const cw = widths.map(w => w * scale)
  const xs = cw.map((_, i) => M + cw.slice(0, i).reduce((a, b) => a + b, 0))
  const cell = (row, yy) => row.forEach((c, i) => {
    const right = i >= cols.length - nNum
    text(c, right ? xs[i] + cw[i] - 2 : xs[i] + 2, yy, right ? { align: 'right' } : undefined)
  })
  const header = () => {
    doc.setFillColor(...C.headBg); doc.rect(M, y, W, 6.5, 'F')
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); color(C.soft); cell(cols, y + 4.4)
    y += 6.5
  }
  if (!r.shifts.rows.length) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); color(C.muted)
    text(r.labels.noShifts, M, y + 3); y += 8
  } else {
    header()
    doc.setFontSize(9)
    r.shifts.rows.forEach(row => {
      if (ensure(6)) header()
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); color(C.text)
      cell(row, y + 4.2)
      doc.setDrawColor(...C.line); doc.line(M, y + 6, M + W, y + 6)
      y += 6
    })
    ensure(7)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); color(C.text)
    cell(r.shifts.total, y + 4.6)
    y += 10
  }

  // Bloques de dos columnas (concepto / importe)
  const block = (title, rows) => {
    if (!rows || !rows.length) return
    y += 5
    heading(title)
    const bw = W * 0.65
    rows.forEach(row => {
      ensure(6)
      doc.setFont('helvetica', row.strong || row.alert ? 'bold' : 'normal')
      doc.setFontSize(9.5)
      color(row.alert ? C.error : row.muted ? C.muted : C.text)
      text(row.label, M + 2, y + 4.2)
      text(row.value, M + bw - 2, y + 4.2, { align: 'right' })
      doc.setDrawColor(...C.line); doc.line(M, y + 6, M + bw, y + 6)
      y += 6
    })
    y += 4
  }
  block(r.labels.pay, r.pay)
  block(r.labels.payslip, r.payslip)
  block(r.labels.absences, r.absences)

  ensure(10)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); color(C.muted)
  text(r.note, M, y + 4, { maxWidth: W })

  return doc
}
