import { selectHolidays, fetchHolidays, regionName } from '../holidays'

const cache = {
  2025: [
    { date: '2025-01-01', name: 'Año Nuevo', global: true, counties: null },
    { date: '2025-03-19', name: 'San José', global: false, counties: ['ES-MC', 'ES-VC'] },
    { date: '2025-05-02', name: 'Fiesta de la Comunidad de Madrid', global: false, counties: ['ES-MD'] }
  ]
}

test('sin comunidad: solo nacionales', () => {
  expect(selectHolidays(cache).map(h => h.date)).toEqual(['2025-01-01'])
})

test('con comunidad: nacionales + autonómicos de esa comunidad', () => {
  const r = selectHolidays(cache, 'ES-MD')
  expect(r).toEqual([
    { date: '2025-01-01', name: 'Año Nuevo', kind: 'nacional' },
    { date: '2025-05-02', name: 'Fiesta de la Comunidad de Madrid', kind: 'autonómico' }
  ])
})

test('festivos locales añadidos a mano, sin duplicar fechas', () => {
  const r = selectHolidays(cache, 'ES-VC', [
    { date: '2025-01-22', name: 'San Vicente Mártir' },
    { date: '2025-01-01', name: 'repetido' }
  ])
  expect(r.map(h => [h.date, h.kind])).toEqual([
    ['2025-01-01', 'nacional'],
    ['2025-01-22', 'local'],
    ['2025-03-19', 'autonómico']
  ])
})

test('acepta la caché antigua (lista de fechas)', () => {
  expect(selectHolidays({ 2025: ['2025-12-25'] })[0]).toEqual({ date: '2025-12-25', name: 'Festivo', kind: 'nacional' })
})

test('fetchHolidays normaliza la respuesta de la API', async () => {
  global.fetch = jest.fn(() => Promise.resolve({
    ok: true,
    json: () => Promise.resolve([
      { date: '2025-01-01', localName: 'Año Nuevo', name: "New Year's Day", global: true, counties: null },
      { date: '2025-04-23', localName: 'San Jorge', global: false, counties: ['ES-AR'] }
    ])
  }))
  const r = await fetchHolidays('ES', 2025)
  expect(global.fetch).toHaveBeenCalledWith('https://date.nager.at/api/v3/PublicHolidays/2025/ES')
  expect(r[1]).toEqual({ date: '2025-04-23', name: 'San Jorge', global: false, counties: ['ES-AR'] })
})

test('regionName', () => {
  expect(regionName('ES-CT')).toBe('Cataluña')
  expect(regionName(null)).toBeUndefined()
})
