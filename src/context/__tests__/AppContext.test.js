import React, { useContext } from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppProvider, AppContext, migrateEntries } from '../AppContext'

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)

const flush = () => act(() => new Promise(r => setTimeout(r, 0)))

beforeEach(async () => {
  await AsyncStorage.clear()
  jest.clearAllMocks()
  global.fetch = jest.fn(() =>
    Promise.resolve({ ok: true, json: () => Promise.resolve([
      { date: '2025-01-01', global: true },
      { date: '2025-03-19', global: false } // autonómico: se excluye
    ]) })
  )
})

async function renderProvider() {
  const ctx = {}
  const Probe = () => { Object.assign(ctx, useContext(AppContext)); return null }
  await act(async () => { TestRenderer.create(<AppProvider><Probe /></AppProvider>) })
  return ctx
}

test('no sobrescribe los fichajes guardados al arrancar', async () => {
  const saved = [{ id: 'a', start: '2025-03-03T07:00:00.000Z', end: '2025-03-03T15:00:00.000Z' }]
  await AsyncStorage.setItem('punchRecords', JSON.stringify(saved))
  AsyncStorage.setItem.mockClear()

  const ctx = await renderProvider()
  await flush()

  expect(ctx.entries).toEqual(saved)
  const writes = AsyncStorage.setItem.mock.calls.filter(([k]) => k === 'punchRecords')
  writes.forEach(([, v]) => expect(JSON.parse(v)).toEqual(saved))
})

test('addEntry guarda el fichaje con id y queda visible para todas las pantallas', async () => {
  const ctx = await renderProvider()
  await flush()
  await act(async () => {
    ctx.addEntry({ start: '2025-03-03T07:00:00.000Z', end: '2025-03-03T15:00:00.000Z' })
  })
  expect(ctx.entries).toHaveLength(1)
  expect(ctx.entries[0].id).toEqual(expect.any(String))
  expect(JSON.parse(await AsyncStorage.getItem('punchRecords'))).toEqual(ctx.entries)
})

test('carga los festivos nacionales del año de los fichajes', async () => {
  await AsyncStorage.setItem('punchRecords', JSON.stringify([
    { id: 'a', start: '2025-01-01T07:00:00.000Z', end: '2025-01-01T15:00:00.000Z' }
  ]))
  const ctx = await renderProvider()
  await flush()
  await flush()
  expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/2025/ES'))
  expect(ctx.holidays).toContain('2025-01-01')
  expect(ctx.holidays).not.toContain('2025-03-19')
})

test('migrateEntries añade id a los fichajes antiguos y descarta incompletos', () => {
  const out = migrateEntries([
    { start: '2025-03-03T07:00:00.000Z', end: '2025-03-03T15:00:00.000Z' },
    { id: 'abc', start: '2025-03-04T07:00:00.000Z', end: '2025-03-04T15:00:00.000Z' },
    { start: '2025-03-05T07:00:00.000Z' }
  ])
  expect(out).toHaveLength(2)
  expect(out[0].id).toEqual(expect.any(String))
  expect(out[1].id).toBe('abc')
})

test('fichaje en curso: se guarda, sobrevive a reiniciar y al cerrarlo crea el turno', async () => {
  let ctx = await renderProvider()
  await flush()
  await act(async () => { ctx.clockIn('h') })
  expect(ctx.activeShift).toEqual({ start: expect.any(String), jobId: 'h' })
  expect(JSON.parse(await AsyncStorage.getItem('activeShift')).jobId).toBe('h')

  // «Reiniciar la app»
  ctx = await renderProvider()
  await flush()
  expect(ctx.activeShift?.jobId).toBe('h')

  let result
  await act(async () => { result = ctx.clockOut(new Date(Date.now() + 2 * 3600 * 1000)) })
  expect(result.shift.jobId).toBe('h')
  expect(ctx.activeShift).toBeNull()
  expect(ctx.entries).toHaveLength(1)
  expect(await AsyncStorage.getItem('activeShift')).toBeNull()
})

test('comunidad autónoma y festivos locales: se aplican y se guardan', async () => {
  await AsyncStorage.setItem('punchRecords', JSON.stringify([
    { id: 'a', start: '2025-01-01T07:00:00.000Z', end: '2025-01-01T15:00:00.000Z' }
  ]))
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve([
    { date: '2025-01-01', localName: 'Año Nuevo', global: true },
    { date: '2025-03-19', localName: 'San José', global: false, counties: ['ES-VC'] }
  ]) }))
  let ctx = await renderProvider()
  await flush(); await flush()
  expect(ctx.holidays).toEqual(['2025-01-01'])

  await act(async () => {
    ctx.setRegion('ES-VC')
    ctx.addCustomHoliday({ date: '2025-01-22', name: 'San Vicente Mártir' })
  })
  expect(ctx.holidays).toEqual(['2025-01-01', '2025-01-22', '2025-03-19'])
  expect(ctx.holidayList[2]).toEqual({ date: '2025-03-19', name: 'San José', kind: 'autonómico' })

  // Reiniciar: se conserva la configuración y no se vuelve a descargar
  global.fetch.mockClear()
  ctx = await renderProvider()
  await flush(); await flush()
  expect(ctx.settings.region).toBe('ES-VC')
  expect(ctx.holidays).toContain('2025-01-22')
  expect(global.fetch).not.toHaveBeenCalledWith(expect.stringContaining('/2025/'))

  await act(async () => { ctx.removeCustomHoliday('2025-01-22') })
  expect(ctx.holidays).not.toContain('2025-01-22')
})

test('guarda y recupera las ausencias marcadas', async () => {
  const ctx = await renderProvider()
  await flush()
  await act(async () => { ctx.markAbsence(['2025-08-04', '2025-08-05'], 'vacation') })
  await flush()
  expect(JSON.parse(await AsyncStorage.getItem('absences'))).toEqual({ '2025-08-04': 'vacation', '2025-08-05': 'vacation' })
  await act(async () => { ctx.clearAbsence(['2025-08-04']) })
  await flush()
  const again = await renderProvider()
  await flush()
  expect(again.absences).toEqual({ '2025-08-05': 'vacation' })
})

test('turnos planificados: se guardan aparte, se confirman y el fichaje los sustituye', async () => {
  const ctx = await renderProvider()
  await flush()
  await act(async () => {
    ctx.addPlanned([
      { start: '2026-12-01T07:00:00.000Z', end: '2026-12-01T15:00:00.000Z' },
      { start: '2026-12-02T07:00:00.000Z', end: '2026-12-02T15:00:00.000Z' }
    ])
  })
  expect(ctx.planned).toHaveLength(2)
  expect(ctx.entries).toHaveLength(0)
  expect(JSON.parse(await AsyncStorage.getItem('plannedShifts'))).toHaveLength(2)

  await act(async () => { ctx.confirmPlanned(ctx.planned[0].id) })
  expect(ctx.entries).toHaveLength(1)
  expect(ctx.planned).toHaveLength(1)

  // Un turno trabajado a la misma hora quita el planificado
  await act(async () => { ctx.addEntry({ start: '2026-12-02T08:00:00.000Z', end: '2026-12-02T14:00:00.000Z' }) })
  expect(ctx.planned).toHaveLength(0)
  expect(ctx.entries).toHaveLength(2)
})
