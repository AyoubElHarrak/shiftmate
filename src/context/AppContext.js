// src/context/AppContext.js

import React, { createContext, useState, useEffect, useMemo } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'

export const AppContext = createContext()

export function AppProvider({ children }) {
  const [entries, setEntries] = useState([])
  const [jobs, setJobs] = useState([])
  const [selectedJobId, setSelectedJobId] = useState(null)

  // Claves de AsyncStorage
  const ENTRIES_KEY = 'punchRecords'
  const JOBS_KEY    = 'jobProfiles'
  const SELECTED_JOB_KEY = 'selectedJobId'

  // Cargar datos al iniciar
  useEffect(() => {
    ;(async () => {
      try {
        const [storedEntries, storedJobs, storedSelectedId] = await Promise.all([
          AsyncStorage.getItem(ENTRIES_KEY),
          AsyncStorage.getItem(JOBS_KEY),
          AsyncStorage.getItem(SELECTED_JOB_KEY),
        ])

        if (storedEntries) setEntries(JSON.parse(storedEntries))
        if (storedJobs) {
          const parsedJobs = JSON.parse(storedJobs)
          setJobs(parsedJobs)
          // Inicializar selectedJobId: carga la última selección o la primera disponible
          if (storedSelectedId) {
            setSelectedJobId(storedSelectedId)
          } else if (parsedJobs.length > 0) {
            setSelectedJobId(parsedJobs[0].id)
          }
        }
      } catch (e) {
        console.error('Error loading data', e)
      }
    })()
  }, [])

  // Guardar en AsyncStorage al actualizar
  useEffect(() => {
    AsyncStorage.setItem(ENTRIES_KEY, JSON.stringify(entries))
  }, [entries])

  useEffect(() => {
    AsyncStorage.setItem(JOBS_KEY, JSON.stringify(jobs))
  }, [jobs])

  // Persistir selección de trabajo
  useEffect(() => {
    if (selectedJobId !== null) {
      AsyncStorage.setItem(SELECTED_JOB_KEY, selectedJobId)
    }
  }, [selectedJobId])

  // Entradas filtradas por trabajo seleccionado
  const filteredEntries = useMemo(
    () => entries.filter(e => e.jobId === selectedJobId),
    [entries, selectedJobId]
  )

  // Funciones para manipular fichajes
  const addEntry = newEntry => setEntries(prev => [...prev, newEntry])
  const updateEntry = updated => setEntries(prev => prev.map(e => e.id === updated.id ? updated : e))
  const deleteEntry = id => setEntries(prev => prev.filter(e => e.id !== id))

  // Funciones para trabajos
  const addJob = job => setJobs(prev => [...prev, job])
  const updateJob = job => setJobs(prev => prev.map(j => j.id === job.id ? job : j))
  const deleteJob = id => setJobs(prev => prev.filter(j => j.id !== id))

  return (
    <AppContext.Provider value={{
      entries,
      jobs,
      selectedJobId,
      setSelectedJobId,
      filteredEntries,
      addEntry,
      updateEntry,
      deleteEntry,
      addJob,
      updateJob,
      deleteJob,
    }}>
      {children}
    </AppContext.Provider>
  )
}
