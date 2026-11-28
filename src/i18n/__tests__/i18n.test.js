import fs from 'fs'
import path from 'path'
import { t, setLanguage, getLanguage, dec, eur, dayLong, monthYear } from '..'
import en from '../en'
import ca from '../ca'

afterEach(() => setLanguage('es'))

test('traduce y sustituye parámetros; sin traducción queda en español', () => {
  setLanguage('es')
  expect(t('Te quedan {n} días de vacaciones', { n: 3 })).toBe('Te quedan 3 días de vacaciones')
  setLanguage('en')
  expect(t('Te quedan {n} días de vacaciones', { n: 3 })).toBe('You have 3 days of annual leave left')
  expect(t('Texto sin traducir')).toBe('Texto sin traducir')
  setLanguage('ca')
  expect(t('Calendario')).toBe('Calendari')
  setLanguage('xx')
  expect(['es', 'en', 'ca']).toContain(getLanguage())
})

test('números y fechas según el idioma', () => {
  setLanguage('es')
  expect(eur(1.5)).toBe('1,50 €')
  expect(dayLong(new Date(2026, 3, 7))).toBe('martes 7 de abril')
  setLanguage('en')
  expect(dec(1.5)).toBe('1.50')
  expect(dayLong(new Date(2026, 3, 7))).toBe('Tuesday, April 7')
  expect(monthYear(new Date(2026, 10, 1))).toBe('November 2026')
  setLanguage('ca')
  expect(dayLong(new Date(2026, 3, 7))).toBe("dimarts 7 d'abril")
  expect(dayLong(new Date(2026, 10, 30))).toBe('dilluns 30 de novembre')
})

// Todos los textos t('…') del código tienen traducción al inglés y al catalán
test('no falta ninguna traducción', () => {
  const root = path.join(__dirname, '..', '..')
  const files = []
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).forEach(d => {
    const p = path.join(dir, d.name)
    if (d.isDirectory()) { if (d.name !== '__tests__' && d.name !== 'i18n') walk(p) } else if (p.endsWith('.js')) files.push(p)
  })
  walk(root)
  const keys = new Set()
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8')
    for (const m of src.matchAll(/(?<![\w.])(?:t|tr)\(\s*'((?:[^'\\]|\\.)*)'/g)) keys.add(m[1])
  }
  expect(keys.size).toBeGreaterThan(200)
  const missing = [...keys].filter(k => !en[k] || !ca[k])
  expect(missing).toEqual([])
})

test('ocultar importes: money y moneyNum enseñan ••• y eur no cambia', () => {
  const { money, moneyNum, setMoneyHidden } = require('..')
  setLanguage('es')
  setMoneyHidden(true)
  expect(money(1234.5)).toBe('••• €')
  expect(moneyNum(1234.5)).toBe('•••')
  expect(eur(1234.5)).toBe('1234,50 €')
  setMoneyHidden(false)
  expect(money(1234.5)).toBe('1234,50 €')
  expect(moneyNum(2)).toBe('2,00')
})
