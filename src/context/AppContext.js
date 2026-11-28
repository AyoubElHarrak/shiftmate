// src/context/AppContext.js
//
// Única fuente de verdad de la app: fichajes, perfiles de trabajo y festivos.
// Todas las pantallas leen y escriben a través de este contexto; ninguna
// debe usar AsyncStorage directamente para estos datos.

import React, { createContext, useState, useEffect, useMemo, useRef } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { fetchHolidays, selectHolidays } from '../utils/holidays'
import { openShift, closeShift } from '../utils/shifts'
import { markDays, clearDays, sanitizeAbsences } from '../utils/absences'
import { sanitizePayslips, setPayslip } from '../utils/payslips'
import { setLanguage, setMoneyHidden } from '../i18n'
import { applyAutoIrpf } from '../utils/irpf'
import { sanitizeSwaps, settleWith } from '../utils/swaps'
import { sanitizePlanned, withoutOverlapping, addPlannedShifts, confirmPlanned as confirmPlannedList } from '../utils/planned'

export const AppContext = createContext()

// Claves de AsyncStorage
const ENTRIES_KEY  = 'punchRecords'
const JOBS_KEY     = 'jobProfiles'
const HOLIDAYS_KEY = 'holidaysCacheV2' // { [year]: [{ date, name, global, counties }] }
const OLD_HOLIDAYS_KEY = 'holidaysByYear' // caché antigua (solo fechas nacionales)
const SETTINGS_KEY = 'settings'        // { region, customHolidays: [{ date, name }] }
const ACTIVE_KEY   = 'activeShift'    // fichaje en curso { start, jobId } o null
const ABSENCES_KEY = 'absences'       // { 'yyyy-MM-dd': 'vacation' | 'sick' | 'off' }
const PAYSLIPS_KEY = 'payslips'       // { 'yyyy-MM': { [jobId]: { net, gross? } } }
const PLANNED_KEY  = 'plannedShifts'  // turnos planificados (cuadrante), aún no trabajados
const SWAPS_KEY    = 'shiftSwaps'     // cambios de turno con compañeros
const COUNTRY      = 'ES'

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

// Los fichajes antiguos se guardaron sin id: se lo añadimos al cargar.
const migrateIds = list => list.map(e => (e.id ? e : { ...e, id: newId() }))
export const migrateEntries = list =>
  migrateIds((Array.isArray(list) ? list : []).filter(e => e && e.start && e.end))

export function AppProvider({ children }) {
  const [entries, setEntries]               = useState([])
  const [rawJobs, setJobs]                  = useState([])
  const [holidaysByYear, setHolidaysByYear] = useState({})
  const [activeShift, setActiveShift]       = useState(null)
  const [settings, setSettings]             = useState({ region: null, customHolidays: [] })
  const [absences, setAbsences]             = useState({})
  const [payslips, setPayslips]             = useState({})
  const [planned, setPlanned]               = useState([])
  const [swaps, setSwaps]                   = useState([])
  const [loaded, setLoaded]                 = useState(false)
  const fetchingYears = useRef(new Set())

  // Cargar datos al iniciar
  useEffect(() => {
    ;(async () => {
      try {
        const [e, j, h, a, st, ab, ps, pl, sw] = await Promise.all([
          AsyncStorage.getItem(ENTRIES_KEY),
          AsyncStorage.getItem(JOBS_KEY),
          AsyncStorage.getItem(HOLIDAYS_KEY),
          AsyncStorage.getItem(ACTIVE_KEY),
          AsyncStorage.getItem(SETTINGS_KEY),
          AsyncStorage.getItem(ABSENCES_KEY),
          AsyncStorage.getItem(PAYSLIPS_KEY),
          AsyncStorage.getItem(PLANNED_KEY),
          AsyncStorage.getItem(SWAPS_KEY)
        ])
        AsyncStorage.removeItem(OLD_HOLIDAYS_KEY)
        if (e) setEntries(migrateEntries(JSON.parse(e)))
        if (j) setJobs(JSON.parse(j))
        if (h) setHolidaysByYear(JSON.parse(h))
        if (a) setActiveShift(JSON.parse(a))
        if (st) setSettings(prev => ({ ...prev, ...JSON.parse(st) }))
        if (ab) setAbsences(sanitizeAbsences(JSON.parse(ab)))
        if (ps) setPayslips(sanitizePayslips(JSON.parse(ps)))
        if (pl) setPlanned(migrateIds(sanitizePlanned(JSON.parse(pl))))
        if (sw) setSwaps(sanitizeSwaps(JSON.parse(sw)))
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
    if (loaded) AsyncStorage.setItem(JOBS_KEY, JSON.stringify(rawJobs))
  }, [rawJobs, loaded])

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(HOLIDAYS_KEY, JSON.stringify(holidaysByYear))
  }, [holidaysByYear, loaded])

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  }, [settings, loaded])

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(ABSENCES_KEY, JSON.stringify(absences))
  }, [absences, loaded])

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(PAYSLIPS_KEY, JSON.stringify(payslips))
  }, [payslips, loaded])

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(PLANNED_KEY, JSON.stringify(planned))
  }, [planned, loaded])

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(SWAPS_KEY, JSON.stringify(swaps))
  }, [swaps, loaded])

  useEffect(() => {
    if (!loaded) return
    if (activeShift) AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(activeShift))
    else AsyncStorage.removeItem(ACTIVE_KEY)
  }, [activeShift, loaded])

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

  // Festivos que aplican (nacionales + comunidad + locales), con nombre…
  const holidayList = useMemo(
    () => selectHolidays(holidaysByYear, settings.region, settings.customHolidays),
    [holidaysByYear, settings.region, settings.customHolidays]
  )
  // …y solo las fechas, que es lo que usan los cálculos.
  const holidays = useMemo(() => holidayList.map(h => h.date), [holidayList])

  // Perfiles para los cálculos: con «IRPF calculado», el % sale de tu
  // situación personal y del bruto anual previsto (ver utils/irpf.js).
  // Perfil edita rawJobs, que es lo que se guarda.
  const jobs = useMemo(
    () => applyAutoIrpf(rawJobs, { entries, holidays, settings }),
    [rawJobs, entries, holidays, settings]
  )

  const setRegion = region => setSettings(s => ({ ...s, region }))
  const setMonthlyGoal = monthlyGoal => setSettings(s => ({ ...s, monthlyGoal }))
  const addCustomHoliday = h => setSettings(s => ({
    ...s,
    customHolidays: [...s.customHolidays.filter(x => x.date !== h.date), h]
      .sort((a, b) => a.date.localeCompare(b.date))
  }))
  const setVacationConfig = vacation => setSettings(s => ({ ...s, vacation }))
  const setRosterConfig = roster => setSettings(s => ({ ...s, roster }))
  const setLanguagePref = language => setSettings(s => ({ ...s, language }))
  const setReminderConfig = reminder => setSettings(s => ({ ...s, reminder }))
  const setTaxProfile = taxProfile => setSettings(s => ({ ...s, taxProfile }))
  const setWorkLimits = workLimits => setSettings(s => ({ ...s, workLimits }))
  const setA11y = a11y => setSettings(s => ({ ...s, a11y }))
  const setJobStartDate = (jobId, iso) => setSettings(s => ({ ...s, jobStartDates: { ...(s.jobStartDates || {}), [jobId]: iso } }))
  const toggleHideMoney = () => setSettings(s => ({ ...s, hideMoney: !s.hideMoney }))
  // Avisos para fichar descartados (solo mientras la app está abierta)
  const [dismissedReminders, setDismissed] = useState([])
  const dismissReminder = id => setDismissed(prev => [...prev, id])
  const markAbsence  = (days, type) => setAbsences(prev => markDays(prev, days, type))
  const clearAbsence = days => setAbsences(prev => clearDays(prev, days))
  // Nómina real de un mes ('yyyy-MM') y perfil; null la borra
  const savePayslip  = (month, jobId, payslip) => setPayslips(prev => setPayslip(prev, month, jobId, payslip))
  const removeCustomHoliday = date => setSettings(s => ({
    ...s, customHolidays: s.customHolidays.filter(x => x.date !== date)
  }))

  // Funciones para manipular fichajes. Un turno trabajado sustituye a los
  // planificados con los que se solapa.
  const addEntry    = entry   => {
    setEntries(prev => [...prev, { ...entry, id: entry.id || newId() }])
    setPlanned(prev => withoutOverlapping(prev, entry))
  }
  const updateEntry = updated => setEntries(prev => prev.map(e => e.id === updated.id ? updated : e))
  const deleteEntry = id      => setEntries(prev => prev.filter(e => e.id !== id))

  // Turnos planificados
  // Añade varios (cuadrante): devuelve cuántos se añadieron y cuántos chocaban
  const addPlanned = shifts => {
    const r = addPlannedShifts(planned, shifts, entries, newId)
    setPlanned(r.planned)
    return { added: r.added, skipped: r.skipped }
  }
  const updatePlanned = shift => setPlanned(prev => prev.map(p => p.id === shift.id ? shift : p))
  const deletePlanned = ids => {
    const set = new Set([].concat(ids))
    setPlanned(prev => prev.filter(p => !set.has(p.id)))
  }
  // Pasa planificados a trabajados; devuelve cuántos se confirmaron
  const confirmPlanned = ids => {
    const r = confirmPlannedList(entries, planned, [].concat(ids))
    setEntries(r.entries)
    setPlanned(r.planned)
    return r.confirmed
  }

  // Cambios de turno con compañeros
  const addSwap    = swap => setSwaps(prev => [...prev, { ...swap, id: swap.id || newId() }])
  const deleteSwap = id => setSwaps(prev => prev.filter(s => s.id !== id))
  const settleSwaps = person => setSwaps(prev => settleWith(prev, person))

  // Fichaje en tiempo real
  const clockIn  = jobId => setActiveShift(openShift(jobId))
  const cancelClock = () => setActiveShift(null)
  // Devuelve { shift } si se guardó, o { error, clash } si no.
  const clockOut = (now = new Date()) => {
    if (!activeShift) return { error: 'not-active' }
    const result = closeShift(activeShift, entries, now)
    if (result.shift) {
      addEntry(result.shift)
      setActiveShift(null)
    }
    return result
  }

  // Restaurar una copia de seguridad (sustituye turnos, perfiles y ajustes)
  const restoreBackup = ({ entries: e, jobs: j, settings: st, absences: ab, payslips: ps, planned: pl, swaps: sw }) => {
    setEntries(e)
    setPlanned(pl || [])
    setJobs(j)
    setAbsences(ab || {})
    setPayslips(ps || {})
    setSwaps(sw || [])
    setSettings(prev => ({ ...prev, region: null, customHolidays: [], monthlyGoal: null, vacation: undefined, ...st }))
  }

  // Funciones para trabajos
  const addJob    = job => setJobs(prev => [...prev, job])
  const updateJob = job => setJobs(prev => prev.map(j => j.id === job.id ? job : j))
  const deleteJob = id  => setJobs(prev => prev.filter(j => j.id !== id))

  // El idioma se fija antes de pintar las pantallas
  setLanguage(settings.language)
  setMoneyHidden(settings.hideMoney)

  return (
    <AppContext.Provider value={{
      loaded,
      entries,
      jobs,
      rawJobs,
      holidays,
      holidayList,
      settings,
      setRegion,
      setMonthlyGoal,
      addCustomHoliday,
      removeCustomHoliday,
      absences,
      markAbsence,
      clearAbsence,
      setVacationConfig,
      setRosterConfig,
      setReminderConfig,
      setTaxProfile,
      setWorkLimits,
      setA11y,
      setJobStartDate,
      setLanguagePref,
      language: settings.language,
      hideMoney: !!settings.hideMoney,
      toggleHideMoney,
      dismissedReminders,
      dismissReminder,
      payslips,
      savePayslip,
      planned,
      addPlanned,
      updatePlanned,
      deletePlanned,
      confirmPlanned,
      swaps,
      addSwap,
      deleteSwap,
      settleSwaps,
      activeShift,
      clockIn,
      clockOut,
      cancelClock,
      addEntry,
      updateEntry,
      deleteEntry,
      addJob,
      updateJob,
      deleteJob,
      restoreBackup
    }}>
      {children}
    </AppContext.Provider>
  )
}
