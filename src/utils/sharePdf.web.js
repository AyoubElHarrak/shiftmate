// src/utils/sharePdf.web.js
//
// Web: el PDF se dibuja con jsPDF en el propio navegador (sin servidor) y se
// comparte o descarga como el CSV. Todo es síncrono hasta compartir, para que
// el navegador lo permita justo tras el toque del botón.

import { renderReportPdf } from './reportPdf'
import { saveFileWeb } from './webFile'

export async function shareReportPdf(report) {
  const bytes = renderReportPdf(report).output('arraybuffer')
  return saveFileWeb(bytes, report.fileName, 'application/pdf')
}
