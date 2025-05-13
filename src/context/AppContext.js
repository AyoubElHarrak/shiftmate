// src/context/AppContext.js

import React, { createContext, useState, useEffect } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'

export const AppContext = createContext()

export function AppProvider({ children }) {
  const [entries, setEntries] = useState([])
  const [jobs, setJobs] = useState([])

  // Claves de AsyncStorage
  const ENTRIES_KEY = 'punchRecords'
  const JOBS_KEY    = 'jobProfiles'

  // Cargar datos al iniciar
  useEffect(() => {
    ;(async () => {
      try {
        const storedEntries = await AsyncStorage.getItem(ENTRIES_KEY)
        if (storedEntries) setEntries(JSON.parse(storedEntries))

        const storedJobs = await AsyncStorage.getItem(JOBS_KEY)
        if (storedJobs) setJobs(JSON.parse(storedJobs))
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
