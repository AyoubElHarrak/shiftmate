// src/utils/a11y.js
//
// Ajustes de accesibilidad (Configurar → Accesibilidad): tamaño del texto de
// la app y alto contraste. VoiceOver y el tamaño de texto del sistema
// (Ajustes del iPhone) también se respetan.

import { TEXT_SCALES } from '../theme'

export function a11yConfig(settings = {}) {
  const a = settings?.a11y || {}
  const scale = Number(a.textScale)
  return {
    textScale: TEXT_SCALES.includes(scale) ? scale : 1,
    highContrast: !!a.highContrast
  }
}
