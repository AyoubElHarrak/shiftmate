// src/context/AppContext.js
//
// Única fuente de verdad de la app: fichajes, perfiles de trabajo y festivos.
// Todas las pantallas leen y escriben a través de este contexto; ninguna
// debe usar AsyncStorage directamente para estos datos.

import React, { createContext, useState, useEffect, useMemo, useRef } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { fetchHolidays } from '../utils/holidays'

export const AppContext = createContext()

// Claves de AsyncStorage
const ENTRIES_KEY  = 'punchRecords'
const JOBS_KEY     = 'jobProfiles'
const HOLIDAYS_KEY = 'holidaysByYear' // { [year]: ['yyyy-MM-dd', …] }
const COUNTRY      = 'ES'

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

// Los fichajes antiguos se guardaron sin id: se lo añadimos al cargar.
export const migrateEntries = list =>
  (Array.isArray(list) ? list : [])
    .filter(e => e && e.start && e.end)
    .map(e => (e.id ? e : { ...e, id: newId() }))

export function AppProvider({ children }) {
  const [entries, setEntries]               = useState([])
  const [jobs, setJobs]                     = useState([])
  const [holidaysByYear, setHolidaysByYear] = useState({})
  const [loaded, setLoaded]                 = useState(false)
  const fetchingYears = useRef(new Set())

  // Cargar datos al iniciar
  useEffect(() => {
    ;(async () => {
      try {
        const [e, j, h] = await Promise.all([
          AsyncStorage.getItem(ENTRIES_KEY),
          AsyncStorage.getItem(JOBS_KEY),
          AsyncStorage.getItem(HOLIDAYS_KEY)
        ])
        if (e) setEntries(migrateEntries(JSON.parse(e)))
        if (j) setJobs(JSON.parse(j))
        if (h) setHolidaysByYear(JSON.parse(h))
      } catch (err) {
        console.error('Error loading data', err)
      } finally {
        setLoaded(true)
      }
    })()
  }, [])

  // Guardar en AsyncStorage al actualizar. No se guarda nada hasta que la
  // carga inicial termina, para no sobrescribir los datos con listas vacías.
  useEffect(() => {
    if (loaded) AsyncStorage.setItem(ENTRIES_KEY, JSON.stringify(entries))
  }, [entries, loaded])

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(JOBS_KEY, JSON.stringify(jobs))
  }, [jobs, loaded])

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(HOLIDAYS_KEY, JSON.stringify(holidaysByYear))
  }, [holidaysByYear, loaded])

  // Descargar los festivos de cada año que tenga fichajes (y el actual)
  // si aún no están en caché. Si falla (sin conexión), se reintenta más adelante.
  useEffect(() => {
    if (!loaded) return
    const years = new Set([new Date().getFullYear()])
    entries.forEach(e => years.add(new Date(e.start).getFullYear()))

    years.forEach(year => {
      if (holidaysByYear[year] || fetchingYears.current.has(year)) return
      fetchingYears.current.add(year)
      fetchHolidays(COUNTRY, year)
        .then(list => setHolidaysByYear(prev => ({ ...prev, [year]: list })))
        .catch(err => console.warn(`No se pudieron cargar los festivos de ${year}`, err))
        .finally(() => fetchingYears.current.delete(year))
    })
  }, [entries, loaded, holidaysByYear])

  const holidays = useMemo(
    () => Object.values(holidaysByYear).flat(),
    [holidaysByYear]
  )

  // Funciones para manipular fichajes
  const addEntry    = entry   => setEntries(prev => [...prev, { ...entry, id: entry.id || newId() }])
  const updateEntry = updated => setEntries(prev => prev.map(e => e.id === updated.id ? updated : e))
  const deleteEntry = id      => setEntries(prev => prev.filter(e => e.id !== id))

  // Funciones para trabajos
  const addJob    = job => setJobs(prev => [...prev, job])
  const updateJob = job => setJobs(prev => prev.map(j => j.id === job.id ? job : j))
  const deleteJob = id  => setJobs(prev => prev.filter(j => j.id !== id))

  return (
    <AppContext.Provider value={{
      loaded,
      entries,
      jobs,
      holidays,
      addEntry,
      updateEntry,
      deleteEntry,
      addJob,
      updateJob,
      deleteJob
    }}>
      {children}
    </AppContext.Provider>
  )
}
