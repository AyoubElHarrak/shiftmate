// src/i18n/index.js
//
// Idiomas de la app: español (el original), inglés y catalán.
//
// Los textos se escriben en español dentro del código y se traducen con
//   t('Te quedan {n} días', { n: 3 })
// El texto en español es la clave: si falta una traducción se ve en español.
// Las traducciones están en en.js y ca.js (un test comprueba que no falte
// ninguna).
//
// El idioma se elige en Configurar; por defecto, el del teléfono (si es
// inglés o catalán) o español.

import { useContext } from 'react'
import { format as fnsFormat } from 'date-fns'
// Solo los tres idiomas (importar 'date-fns/locale' metía todos en la web)
import { es as esLocale } from 'date-fns/locale/es'
import { enUS } from 'date-fns/locale/en-US'
import { ca as caLocale } from 'date-fns/locale/ca'
import en from './en'
import ca from './ca'

export const LANGUAGES = [
  { code: 'es', name: 'Español' },
  { code: 'en', name: 'English' },
  { code: 'ca', name: 'Català' }
]
const DICTS = { en, ca }
const DATE_LOCALES = { es: esLocale, en: enUS, ca: caLocale }

let current = 'es'

export function detectLanguage() {
  let tag = ''
  try {
    tag = (typeof navigator !== 'undefined' && navigator.language) ||
      Intl.DateTimeFormat().resolvedOptions().locale || ''
  } catch { /* sin Intl */ }
  const code = String(tag).toLowerCase().slice(0, 2)
  return code === 'en' || code === 'ca' ? code : 'es'
}

export const resolveLanguage = lang => (LANGUAGES.some(l => l.code === lang) ? lang : detectLanguage())
export const setLanguage = lang => { current = resolveLanguage(lang) }
export const getLanguage = () => current

/** Traduce un texto escrito en español; {nombre} se sustituye por params.nombre. */
export function t(text, params) {
  const dict = DICTS[current]
  const out = (dict && dict[text]) || text
  return params ? out.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? String(params[k]) : m)) : out
}

// ---- Números y fechas ---------------------------------------------------

const sep = () => (current === 'en' ? '.' : ',')
/** Número con 2 decimales (coma en español y catalán). */
export const dec = (n, digits = 2) => (n || 0).toFixed(digits).replace('.', sep())
export const eur = n => `${dec(n)} €`

// ---- Ocultar importes ---------------------------------------------------
// Con «ocultar importes» (botón del ojo en Calendario y Resumen) las
// pantallas enseñan ••• en vez del dinero. Las exportaciones (CSV, PDF) no
// cambian: son algo que la persona pide expresamente.
export const HIDDEN = '•••'
let moneyHidden = false
export const setMoneyHidden = on => { moneyHidden = !!on }
export const isMoneyHidden = () => moneyHidden
/** Importe con € para pantalla, o «••• €» si están ocultos. */
export const money = n => (moneyHidden ? `${HIDDEN} €` : eur(n))
/** Número de un importe para pantalla (sin €), o ••• si están ocultos. */
export const moneyNum = n => (moneyHidden ? HIDDEN : dec(n))
export const hrs = n => `${dec(n)} h`

export const dateLocale = () => DATE_LOCALES[current]
export const capitalize = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

/** format de date-fns con el idioma actual. */
export const fmt = (date, pattern) => fnsFormat(date, pattern, { locale: DATE_LOCALES[current] })

/** «Lunes 30 de noviembre» / «Monday, November 30» / «Dilluns 30 de novembre». */
export function dayLong(date) {
  if (current === 'en') return fmt(date, 'EEEE, MMMM d')
  if (current === 'ca') {
    const month = fmt(date, 'LLLL')
    return `${fmt(date, 'EEEE d')} ${/^[aeiouàèéíòóú]/i.test(month) ? "d'" : 'de '}${month}`
  }
  return fmt(date, "EEEE d 'de' MMMM")
}
/** «Noviembre 2026». */
export const monthYear = date => capitalize(fmt(date, 'LLLL yyyy'))
/** «lun 30 nov» */
export const dayShort = date => fmt(date, current === 'en' ? 'EEE, MMM d' : 'EEE d MMM')

/** Hook: devuelve t y fuerza a repintar cuando cambia el idioma. */
export function useT() {
  // Importado aquí para evitar el ciclo AppContext ↔ i18n al cargar
  const { AppContext } = require('../context/AppContext')
  useContext(AppContext)
  return t
}

const DAY_INITIALS = {
  es: ['L', 'M', 'X', 'J', 'V', 'S', 'D'],
  en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  ca: ['Dl', 'Dt', 'Dc', 'Dj', 'Dv', 'Ds', 'Dg']
}
const MONTH_INITIALS = {
  es: ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'],
  en: ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'],
  ca: ['G', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
}
/** Inicial del día de la semana (0 = lunes). */
export const dayInitial = i => DAY_INITIALS[current][i]
/** Inicial del mes (0 = enero). */
export const monthInitial = m => MONTH_INITIALS[current][m]
