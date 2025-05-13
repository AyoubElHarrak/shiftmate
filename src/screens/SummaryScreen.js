// src/screens/SummaryScreen.js

import React, { useContext, useState, useEffect, useMemo } from 'react'
import { View, StyleSheet } from 'react-native'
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
import { format }       from 'date-fns'
import { es }           from 'date-fns/locale'
import { generateCsv }  from '../utils/export'
import * as FileSystem  from 'expo-file-system'
import * as Sharing     from 'expo-sharing'

// Convierte minutos a horas con dos decimales
const minutesToHours = mins => Math.round((mins / 60) * 100) / 100

export default function SummaryScreen() {
  const { entries = [], jobs = [] } = useContext(AppContext)

  const today = new Date()
  const [monthStart, setMonthStart] = useState(startOfMonth(today))
  const [weekStart, setWeekStart]   = useState(
    startOfWeek(startOfMonth(today), { weekStartsOn: 1 })
  )

  // Cuando cambie el mes, reseteamos la semana al primer lunes de ese mes
  useEffect(() => {
    setWeekStart(startOfWeek(monthStart, { weekStartsOn: 1 }))
  }, [monthStart])

  // Handlers de swipe de mes
  const handleMonthLeft  = () => setMonthStart(m => addMonths(m, -1))
  const handleMonthRight = () => setMonthStart(m => addMonths(m, +1))

  // Handlers de swipe de semana, limitados al mes activo
  const handleWeekLeft = () => {
    const prev = addWeeks(weekStart, -1)
    if (prev >= startOfMonth(monthStart)) setWeekStart(prev)
  }
  const handleWeekRight = () => {
    const next = addWeeks(weekStart, +1)
    if (next <= endOfMonth(monthStart)) setWeekStart(next)
  }

  // Filtrar entradas de la semana y del mes
  const weekEntries = useMemo(
    () =>
      entries.filter(e => {
        const d = new Date(e.start)
        return d >= weekStart && d < addWeeks(weekStart, 1)
      }),
    [entries, weekStart]
  )
  const monthEntries = useMemo(
    () =>
      entries.filter(e => {
        const d = new Date(e.start)
        return d >= monthStart && d <= endOfMonth(monthStart)
      }),
    [entries, monthStart]
  )

  // Sumar minutos trabajados
  const totalWeekMinutes = weekEntries.reduce((sum, e) => {
    const st = new Date(e.start)
    let en = new Date(e.end)
    if (en <= st) en = new Date(en.getTime() + 24 * 3600 * 1000)
    return sum + Math.round((en - st) / 60000)
  }, 0)
  const totalMonthMinutes = monthEntries.reduce((sum, e) => {
    const st = new Date(e.start)
    let en = new Date(e.end)
    if (en <= st) en = new Date(en.getTime() + 24 * 3600 * 1000)
    return sum + Math.round((en - st) / 60000)
  }, 0)

  // Convertir a horas y calcular importe según tarifa base
  const hoursWeek  = minutesToHours(totalWeekMinutes)
  const hoursMonth = minutesToHours(totalMonthMinutes)
  const rate       = jobs[0]?.hourlyRate || 0
  const payWeek    = Math.round(hoursWeek  * rate * 100) / 100
  const payMonth   = Math.round(hoursMonth * rate * 100) / 100

  // Función unificada para exportar CSV
  const exportCsv = async (slice, prefix) => {
    const csv  = generateCsv(slice, jobs)
    const name = `${prefix}-${format(
      prefix === 'semana' ? weekStart : monthStart,
      prefix === 'semana' ? 'yyyyMMdd' : 'yyyyMM'
    )}.csv`
    const uri = FileSystem.documentDirectory + name
    await FileSystem.writeAsStringAsync(uri, csv, {
      encoding: FileSystem.EncodingType.UTF8
    })
    await Sharing.shareAsync(uri)
  }

  return (
    <View style={styles.container}>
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
          entries={entries}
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
          entries={entries}
          onSwipeLeft={handleMonthLeft}
          onSwipeRight={handleMonthRight}
        />
      </View>

      {/* Botones de Exportación */}
      <View style={styles.buttonsContainer}>
        <Button mode="contained" onPress={() => exportCsv(weekEntries, 'semana')}>
          Exportar CSV Semana
        </Button>
        <Button mode="contained" onPress={() => exportCsv(monthEntries, 'mes')}>
          Exportar CSV Mes
        </Button>
      </View>

      {/* Totales de Horas y € */}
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
  container: {
    flex:            1,
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingTop:       16
  },
  chartContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius:    8,
    marginVertical:  12,
    padding:         16,
    alignItems:      'center',
    justifyContent:  'center'
  },
  chartTitle: {
    fontSize:     14,
    fontWeight:   '600',
    marginBottom: 8
  },
  buttonsContainer: {
    flexDirection:   'row',
    justifyContent:  'space-around',
    paddingVertical: 16
  },
  footer: {
    flexDirection:   'row',
    justifyContent:  'space-around',
    paddingVertical: 12,
    backgroundColor: '#F3F4F6',
    borderRadius:    8,
    marginVertical:  8
  },
  footerBlock: {
    alignItems: 'center'
  },
  footerLabel: {
    fontSize: 12,
    color:    '#555'
  },
  footerValue: {
    fontSize:   20,
    fontWeight: '600'
  },
  footerSub: {
    fontSize: 12,
    color:    '#777'
  }
})
