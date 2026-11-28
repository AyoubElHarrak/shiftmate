// src/components/HoursBarChart.js
//
// Gráfica de barras de horas con título y navegación (flechas o deslizar:
// deslizar a la izquierda = siguiente, a la derecha = anterior).

import React from 'react'
import { View, StyleSheet } from 'react-native'
import { Text, IconButton } from 'react-native-paper'
import { PanGestureHandler, State } from 'react-native-gesture-handler'

const MAX_BAR_HEIGHT = 90
const MIN_BAR_HEIGHT = 3

const fmtHours = h => (h === 0 ? '' : Number.isInteger(h) ? String(h) : h.toFixed(1).replace('.', ','))

export default function HoursBarChart({ title, bars = [], onPrev, onNext, testID }) {
  const max = Math.max(...bars.map(b => b.hours), 1)

  const onHandlerStateChange = ({ nativeEvent }) => {
    if (nativeEvent.oldState !== State.ACTIVE) return
    if (nativeEvent.translationX < -50) onNext?.()
    else if (nativeEvent.translationX > 50) onPrev?.()
  }

  return (
    <View style={styles.card} testID={testID}>
      <View style={styles.header}>
        <IconButton icon="chevron-left" accessibilityLabel="Anterior" onPress={onPrev} />
        <Text style={styles.title}>{title}</Text>
        <IconButton icon="chevron-right" accessibilityLabel="Siguiente" onPress={onNext} />
      </View>
      <PanGestureHandler activeOffsetX={[-20, 20]} onHandlerStateChange={onHandlerStateChange}>
        <View style={styles.chart}>
          {bars.map((b, i) => (
            <View key={i} style={styles.column}>
              <Text style={styles.value}>{fmtHours(b.hours)}</Text>
              <View
                style={[
                  styles.bar,
                  { height: Math.max(MIN_BAR_HEIGHT, (b.hours / max) * MAX_BAR_HEIGHT) },
                  b.hours === 0 && styles.barEmpty
                ]}
              />
              <Text style={styles.label} numberOfLines={1}>{b.label}</Text>
            </View>
          ))}
        </View>
      </PanGestureHandler>
    </View>
  )
}

const styles = StyleSheet.create({
  card:     { backgroundColor: '#F9FAFB', borderRadius: 8, marginBottom: 12, paddingBottom: 12 },
  header:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title:    { fontSize: 15, fontWeight: '600' },
  chart:    { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 8 },
  column:   { flex: 1, alignItems: 'center', marginHorizontal: 3 },
  value:    { fontSize: 11, color: '#374151', marginBottom: 2, minHeight: 14 },
  bar:      { width: '70%', maxWidth: 32, backgroundColor: '#3B82F6', borderRadius: 3 },
  barEmpty: { backgroundColor: '#D1D5DB' },
  label:    { marginTop: 4, fontSize: 11, color: '#6B7280' }
})
