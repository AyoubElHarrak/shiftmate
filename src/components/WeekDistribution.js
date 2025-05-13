// src/components/WeekDistribution.js

import React, { useRef } from 'react'
import { View, Text, StyleSheet, Animated } from 'react-native'
import { PanGestureHandler, State } from 'react-native-gesture-handler'
import {
  differenceInMinutes,
  isSameDay,
  format,
  startOfWeek,
  addDays
} from 'date-fns'
import { es } from 'date-fns/locale'

export default function WeekDistribution({
  currentWeekStart,
  entries = [],
  onSwipeLeft,
  onSwipeRight
}) {
  const translateX = useRef(new Animated.Value(0)).current

  // Generar fechas de lunes a domingo a partir de currentWeekStart
  const weekStart = startOfWeek(currentWeekStart, { weekStartsOn: 1 })
  const days = Array.from({ length: 7 }).map((_, i) => addDays(weekStart, i))

  // Calcular minutos totales por día
  const dailyTotals = days.map(date => {
    const dayEntries = entries.filter(e => isSameDay(new Date(e.start), date))
    return dayEntries.reduce((sum, e) => {
      const st = new Date(e.start)
      let   en = new Date(e.end)
      if (en <= st) en = addDays(en, 1)
      return sum + differenceInMinutes(en, st)
    }, 0)
  })

  const maxMinutes    = Math.max(...dailyTotals, 1)
  const MAX_BAR_HEIGHT = 100
  const MIN_BAR_HEIGHT = 4

  // Gestos de swipe
  const onGestureEvent = Animated.event(
    [{ nativeEvent: { translationX: translateX } }],
    { useNativeDriver: true }
  )
  const onHandlerStateChange = ({ nativeEvent }) => {
    if (nativeEvent.oldState === State.ACTIVE) {
      if (nativeEvent.translationX < -50) onSwipeLeft()
      else if (nativeEvent.translationX > 50) onSwipeRight()
      translateX.setValue(0)
    }
  }

  return (
    <PanGestureHandler
      onGestureEvent={onGestureEvent}
      onHandlerStateChange={onHandlerStateChange}
    >
      <Animated.View style={[styles.container, { transform: [{ translateX }] }]}>
        {days.map((date, index) => {
          const totalMinutes = dailyTotals[index]
          const scaledHeight  = Math.round((totalMinutes / maxMinutes) * MAX_BAR_HEIGHT)
          const barHeight     = Math.max(MIN_BAR_HEIGHT, Math.min(scaledHeight, MAX_BAR_HEIGHT))
          const label         = format(date, 'EEEEEE', { locale: es }).charAt(0).toUpperCase()

          return (
            <View key={date.toISOString()} style={styles.dayItem}>
              <View style={[styles.bar, { height: barHeight }]} />
              <Text style={styles.dayName}>{label}</Text>
            </View>
          )
        })}
      </Animated.View>
    </PanGestureHandler>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection:    'row',
    justifyContent:   'space-around',
    alignItems:       'flex-end',
    height:           150,
    paddingHorizontal: 24,
    paddingVertical:   16
  },
  dayItem: {
    alignItems:       'center',
    marginHorizontal: 12
  },
  bar: {
    width:           24,
    backgroundColor: '#3B82F6',
    marginBottom:    8
  },
  dayName: {
    fontSize:   12,
    fontWeight: '500',
    marginTop:  4
  }
})
