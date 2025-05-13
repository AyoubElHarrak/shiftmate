// src/components/MonthSummary.js

import React, { useRef } from 'react'
import {
  View,
  Text,
  StyleSheet,
  Animated,
  useWindowDimensions
} from 'react-native'
import { PanGestureHandler, State } from 'react-native-gesture-handler'
import {
  startOfMonth,
  endOfMonth,
  addDays,
  getDay,
  differenceInMinutes,
  parseISO,
  isWithinInterval,
  format
} from 'date-fns'
import { es } from 'date-fns/locale'

const MAX_BAR_HEIGHT    = 100
const MIN_BAR_HEIGHT    = 4
const HORIZONTAL_PADDING = 16
const BAR_MARGIN         = 8

export default function MonthSummary({
  currentMonthStart = new Date(),
  entries           = [],
  onSwipeLeft       = () => {},
  onSwipeRight      = () => {}
}) {
  // 1. Asegurar que monthDate es siempre un Date válido
  const monthDate =
    currentMonthStart instanceof Date
      ? currentMonthStart
      : (typeof currentMonthStart === 'string'
         ? parseISO(currentMonthStart)
         : new Date())

  const monthStart = startOfMonth(monthDate)
  const monthEnd   = endOfMonth(monthDate)

  // 2. Construir array de grupos lunes→domingo,
  //    siendo el primer grupo desde el día 1 hasta el primer domingo
  const groupTotals = []
  let groupStart = monthStart

  // Primer grupo: del día 1 al primer domingo
  const dow          = getDay(groupStart)      // 0=domingo,1=lunes…6=sábado
  const daysToSunday = (7 - dow) % 7
  let groupEnd       = addDays(groupStart, daysToSunday)
  if (groupEnd > monthEnd) groupEnd = monthEnd

  // Helper para total de minutos en un intervalo
  const calcTotal = (start, end) => {
    if (!Array.isArray(entries)) return 0
    return entries
      .filter(e => e && e.start && e.end)
      .map(e => ({
        start: typeof e.start === 'string' ? parseISO(e.start) : e.start,
        end:   typeof e.end   === 'string' ? parseISO(e.end)   : e.end
      }))
      .filter(e => isWithinInterval(e.start, { start, end }))
      .reduce((sum, e) => {
        let st = e.start, en = e.end
        if (en <= st) en = addDays(en, 1)
        return sum + differenceInMinutes(en, st)
      }, 0)
  }

  // Añadir primer grupo
  groupTotals.push({
    groupStart,
    groupEnd,
    total: calcTotal(groupStart, groupEnd)
  })

  // Grupos siguientes de lunes a domingo
  let nextStart = addDays(groupEnd, 1)
  while (nextStart <= monthEnd) {
    groupStart = nextStart
    groupEnd   = addDays(groupStart, 6)
    if (groupEnd > monthEnd) groupEnd = monthEnd

    groupTotals.push({
      groupStart,
      groupEnd,
      total: calcTotal(groupStart, groupEnd)
    })
    nextStart = addDays(groupEnd, 1)
  }

  // 3. Preparar dimensiones y escalas
  const groupCount = Math.max(groupTotals.length, 1)
  const maxTotal   = Math.max(...groupTotals.map(g => g.total), 1)
  const { width }  = useWindowDimensions()
  const totalMargin = BAR_MARGIN * 2 * groupCount
  const barWidth    = (width - HORIZONTAL_PADDING*2 - totalMargin) / groupCount

  // 4. Configurar swipe
  const translateX = useRef(new Animated.Value(0)).current
  const onGestureEvent = Animated.event(
    [{ nativeEvent: { translationX: translateX } }],
    { useNativeDriver: true }
  )
  const onHandlerStateChange = evt => {
    if (evt.nativeEvent.state === State.END) {
      const dx = evt.nativeEvent.translationX
      if (dx < -50) onSwipeLeft()
      else if (dx > 50) onSwipeRight()
      Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start()
    }
  }

  return (
    <PanGestureHandler
      onGestureEvent={onGestureEvent}
      onHandlerStateChange={onHandlerStateChange}
    >
      <Animated.View
        style={[
          styles.container,
          { transform: [{ translateX }] }
        ]}
      >
        {groupTotals.map((g, idx) => {
          const height = Math.max(
            (g.total / maxTotal) * MAX_BAR_HEIGHT,
            MIN_BAR_HEIGHT
          )
          const label = `${format(g.groupStart, 'd', { locale: es })}–${format(
            g.groupEnd,
            'd',
            { locale: es }
          )}`

          return (
            <View
              key={idx}
              style={[
                styles.barContainer,
                { width: barWidth, marginHorizontal: BAR_MARGIN }
              ]}
            >
              <View style={[styles.bar, { height }]} />
              <Text style={styles.label}>{label}</Text>
            </View>
          )
        })}
      </Animated.View>
    </PanGestureHandler>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection:   'row',
    alignItems:      'flex-end',
    height:          MAX_BAR_HEIGHT + 30,
    paddingHorizontal: HORIZONTAL_PADDING
  },
  barContainer: {
    alignItems: 'center'
  },
  bar: {
    width:          '100%',
    backgroundColor: '#3B82F6'
  },
  label: {
    marginTop:  4,
    fontSize:   12,
    textAlign: 'center'
  }
})
