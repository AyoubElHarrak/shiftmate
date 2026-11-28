import { GUIDES, guideById } from '../guides'
import { startGuide, moveGuide, stopGuide, currentStep, goToStep, getGuide } from '../../utils/guide'
import en from '../../i18n/en'
import ca from '../../i18n/ca'

const TABS = ['Calendario', 'Fichar', 'Resumen', 'Perfil', 'Configurar']
const OPENS = {
  Perfil: ['convenio', 'calculator', 'severance'],
  Resumen: ['simulator', 'month', 'year'],
  Configurar: ['guides', 'tax', 'holidays', 'vacation', 'limits', 'reminder', 'backup'],
  Calendario: [], Fichar: []
}

test('las guías tienen pasos válidos y la de la nómina va primero', () => {
  expect(GUIDES[0].id).toBe('payslip')
  expect(new Set(GUIDES.map(g => g.id)).size).toBe(GUIDES.length)
  GUIDES.forEach(g => {
    expect(g.steps.length).toBeGreaterThan(0)
    g.steps.forEach(s => {
      expect(TABS).toContain(s.tab)
      if (s.open) expect(OPENS[s.tab]).toContain(s.open)
    })
  })
})

test('todos los textos de las guías están en inglés y catalán', () => {
  const texts = GUIDES.flatMap(g => [g.title, g.summary, ...g.steps.map(s => s.text)])
  texts.forEach(s => {
    expect(en[s]).toBeTruthy()
    expect(ca[s]).toBeTruthy()
  })
})

test('avanzar, retroceder y terminar una guía', () => {
  const nav = { navigate: jest.fn() }
  const first = startGuide('payslip')
  expect(first.index).toBe(0)
  goToStep(nav, first)
  expect(nav.navigate).toHaveBeenCalledWith('Perfil', expect.objectContaining({ guideOpen: 'convenio' }))
  expect(moveGuide(-1).index).toBe(0)
  expect(moveGuide(1).index).toBe(1)
  const total = guideById('payslip').steps.length
  for (let i = 1; i < total - 1; i++) moveGuide(1)
  expect(currentStep().index).toBe(total - 1)
  expect(moveGuide(1)).toBeNull()
  expect(getGuide()).toBeNull()
  startGuide('nope')
  expect(getGuide()).toBeNull()
  startGuide('punch'); stopGuide()
  expect(currentStep()).toBeNull()
})
