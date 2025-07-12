// src/screens/SummaryScreen.js

import React, {
  useContext,
  useState,
  useEffect,
  useMemo,
  useRef
} from 'react'
import {
  View,
  StyleSheet,
  PanResponder,
  Dimensions
} from 'react-native'
import { Text, Button } from 'react-native-paper'
import WeekDistribution from '../components/WeekDistribution'
import MonthSummary      from '../components/MonthSummary'
import { AppContext }    from '../context/AppContext'
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  addMonths,
  addWeeks,
  addDays
} from 'date-fns'
import { format }      from 'date-fns'
import { es }          from 'date-fns/locale'
import { generateCsv } from '../utils/export'
import * as FileSystem from 'expo-file-system'
import * as Sharing    from 'expo-sharing'
import {
  calcHoursBetween,
  calcPayBetween
} from '../utils/calculations'

const { width: SCREEN_WIDTH } = Dimensions.get('window')

export default function SummaryScreen() {
  const {
    jobs = [],
    selectedJobId,
    setSelectedJobId,
    filteredEntries = []
  } = useContext(AppContext)

  // Índice del perfil activo
  const currentIndex = jobs.findIndex(j => j.id === selectedJobId)
  const prevJob = jobs[(currentIndex - 1 + jobs.length) % jobs.length]
  const nextJob = jobs[(currentIndex + 1) % jobs.length]
  const currentJob = jobs[currentIndex] || {}

  // PanResponder para cambio por swipe
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) =>
        Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 20,
      onPanResponderRelease: (_, { dx }) => {
        if (dx > 50 && prevJob) setSelectedJobId(prevJob.id)
        else if (dx < -50 && nextJob) setSelectedJobId(nextJob.id)
      }
    })
  ).current

  // Fechas para semana/mes
  const today = new Date()
  const [monthStart, setMonthStart] = useState(startOfMonth(today))
  const [weekStart, setWeekStart]   = useState(
    startOfWeek(startOfMonth(today), { weekStartsOn: 1 })
  )
  useEffect(() => {
    setWeekStart(startOfWeek(monthStart, { weekStartsOn: 1 }))
  }, [monthStart])

  const handleMonthLeft  = () => setMonthStart(m => addMonths(m, -1))
  const handleMonthRight = () => setMonthStart(m => addMonths(m, +1))
  const handleWeekLeft   = () => {
    const prev = addWeeks(weekStart, -1)
    if (prev >= startOfMonth(monthStart)) setWeekStart(prev)
  }
  const handleWeekRight  = () => {
    const next = addWeeks(weekStart, +1)
    if (next <= endOfMonth(monthStart)) setWeekStart(next)
  }

  // Filtrado de entradas
  const weekEntries = useMemo(
    () =>
      filteredEntries.filter(e => {
        const d = new Date(e.start)
        return d >= weekStart && d < addWeeks(weekStart, 1)
      }),
    [filteredEntries, weekStart]
  )
  const monthEntries = useMemo(
    () =>
      filteredEntries.filter(e => {
        const d = new Date(e.start)
        return d >= monthStart && d <= endOfMonth(monthStart)
      }),
    [filteredEntries, monthStart]
  )

  // Cálculos de horas y pago
  const baseRate = currentJob.hourlyRate || 0
  const weekEnd  = addWeeks(weekStart, 1)
  const monthEnd = addDays(endOfMonth(monthStart), 1)
  const hoursWeek  = calcHoursBetween(filteredEntries, weekStart, weekEnd)
  const payWeek    = calcPayBetween(filteredEntries, weekStart, weekEnd, baseRate)
  const hoursMonth = calcHoursBetween(filteredEntries, monthStart, monthEnd)
  const payMonth   = calcPayBetween(filteredEntries, monthStart, monthEnd, baseRate)

  // Export CSV
  const exportCsv = async (slice, prefix) => {
    const csv  = generateCsv(slice, jobs)
    const name = `${prefix}-${format(
      prefix === 'semana' ? weekStart : monthStart,
      prefix === 'semana' ? 'yyyyMMdd' : 'yyyyMM'
    )}.csv`
    const uri = FileSystem.documentDirectory + name
    await FileSystem.writeAsStringAsync(uri, csv, { encoding: FileSystem.EncodingType.UTF8 })
    await Sharing.shareAsync(uri)
  }

  return (
    <View style={styles.container}>
      {/* Carrousel de perfiles central con swipe */}
      <View style={styles.carousel} {...panResponder.panHandlers}>
        {prevJob && (
          <Text
            onPress={() => setSelectedJobId(prevJob.id)}
            style={styles.inactiveProfile}
          >
            {prevJob.name}
          </Text>
        )}
        <Text style={styles.activeProfile}>
          {currentJob.name}
        </Text>
        {nextJob && (
          <Text
            onPress={() => setSelectedJobId(nextJob.id)}
            style={styles.inactiveProfile}
          >
            {nextJob.name}
          </Text>
        )}
      </View>

      {/* Distribución Semanal */}
      <View style={styles.chartContainer}>
        <Text style={styles.chartTitle}>
          {`${format(weekStart, 'd', { locale: es })}–${format(
            addDays(weekStart, 6),
            'd',
            { locale: es }
          )}`}
        </Text>
        <WeekDistribution
          currentWeekStart={weekStart}
          entries={filteredEntries}
          onSwipeLeft={handleWeekLeft}
          onSwipeRight={handleWeekRight}
        />
      </View>

      {/* Resumen Mensual */}
      <View style={styles.chartContainer}>
        <Text style={styles.chartTitle}>
          {format(monthStart, 'MMMM, yyyy', { locale: es })}
        </Text>
        <MonthSummary
          currentMonthStart={monthStart}
          entries={filteredEntries}
          onSwipeLeft={handleMonthLeft}
          onSwipeRight={handleMonthRight}
        />
      </View>

      {/* Exportar CSV */}
      <View style={styles.buttonsContainer}>
        <Button mode="contained" onPress={() => exportCsv(weekEntries, 'semana')}>
          CSV Semana
        </Button>
        <Button mode="contained" onPress={() => exportCsv(monthEntries, 'mes')}>
          CSV Mes
        </Button>
      </View>

      {/* Totales */}
      <View style={styles.footer}>
        <View style={styles.footerBlock}>
          <Text style={styles.footerLabel}>Horas semana</Text>
          <Text style={styles.footerValue}>{hoursWeek.toFixed(2)}</Text>
          <Text style={styles.footerSub}>€ {payWeek.toFixed(2)}</Text>
        </View>
        <View style={styles.footerBlock}>
          <Text style={styles.footerLabel}>Horas mes</Text>
          <Text style={styles.footerValue}>{hoursMonth.toFixed(2)}</Text>
          <Text style={styles.footerSub}>€ {payMonth.toFixed(2)}</Text>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container:     { flex: 1, backgroundColor: '#fff' },
  carousel:      {
    flexDirection:  'row',
    justifyContent: 'space-around',
    alignItems:     'center',
    paddingVertical: 12
  },
  activeProfile: {
    fontSize:   20,
    fontWeight: '700'
  },
  inactiveProfile: {
    fontSize:  16,
    color:     '#6B7280',
    opacity:   0.4
  },
  chartContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius:    8,
    marginVertical:  12,
    padding:         16,
    alignItems:      'center'
  },
  chartTitle:    {
    fontSize:     14,
    fontWeight:   '600',
    marginBottom: 8
  },
  buttonsContainer: {
    flexDirection:  'row',
    justifyContent: 'space-around',
    paddingVertical:16
  },
  footer:        {
    flexDirection:  'row',
    justifyContent: 'space-around',
    paddingVertical:12,
    backgroundColor:'#F3F4F6',
    borderRadius:   8,
    marginVertical: 8
  },
  footerBlock:   { alignItems: 'center' },
  footerLabel:   { fontSize: 12, color: '#555' },
  footerValue:   { fontSize: 20, fontWeight: '600' },
  footerSub:     { fontSize: 12, color: '#777' }
})
