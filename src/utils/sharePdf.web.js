// src/utils/sharePdf.web.js
//
// Web: el PDF se dibuja con jsPDF en el propio navegador (sin servidor) y se
// comparte o descarga como el CSV.
//
// jsPDF pesa mucho, así que se carga aparte (no al abrir la app): Resumen
// llama a preloadPdf() al abrirse y, al tocar el botón, ya está listo. Así
// compartir sigue ocurriendo justo tras el toque, como pide el navegador.

import { saveFileWeb } from './webFile'

let loading = null
export function preloadPdf() {
  if (!loading) loading = import('./reportPdf').catch(err => { loading = null; throw err })
  return loading
}

export async function shareReportPdf(report) {
  const { renderReportPdf } = await preloadPdf()
  const bytes = renderReportPdf(report).output('arraybuffer')
  return saveFileWeb(bytes, report.fileName, 'application/pdf')
}
