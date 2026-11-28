// src/utils/webFile.js
//
// Guardar un archivo (CSV, copia JSON) desde la versión web.
// En el iPhone (y Android) abre la hoja de compartir del sistema con el
// archivo adjunto: Guardar en Archivos, correo, WhatsApp… Si el navegador no
// lo permite (ordenador), lo descarga como siempre.
// Hay que llamarla directamente desde el toque del botón, sin esperar antes
// a nada, porque el navegador solo deja compartir justo tras un toque.

export async function saveFileWeb(content, name, mimeType) {
  const blob = new Blob([content], { type: mimeType })

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function') {
    const file = new File([blob], name, { type: mimeType })
    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name })
        return 'shared'
      } catch (err) {
        // El usuario cerró la hoja de compartir: no es un error
        if (err && err.name === 'AbortError') return 'cancelled'
        // Otro fallo: seguimos con la descarga normal
      }
    }
  }

  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}
