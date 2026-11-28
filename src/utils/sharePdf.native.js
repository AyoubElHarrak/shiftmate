// src/utils/sharePdf.native.js
//
// Móvil: expo-print convierte el HTML del informe en un PDF y se abre la
// hoja de compartir (Guardar en Archivos, WhatsApp, correo…).

import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import { File, Paths } from 'expo-file-system'
import { reportHtml } from './report'

export async function shareReportPdf(report) {
  const { uri } = await Print.printToFileAsync({ html: reportHtml(report), width: 595, height: 842 })
  // Le damos un nombre legible (expo-print usa uno aleatorio)
  let target = uri
  try {
    const dest = new File(Paths.cache, report.fileName)
    if (dest.exists) dest.delete()
    new File(uri).move(dest)
    target = dest.uri
  } catch (err) {
    console.warn('No se pudo renombrar el PDF', err)
  }
  await Sharing.shareAsync(target, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: report.fileName })
}

// En el móvil el PDF lo hace el sistema: no hay nada que precargar
export function preloadPdf() { return Promise.resolve() }
