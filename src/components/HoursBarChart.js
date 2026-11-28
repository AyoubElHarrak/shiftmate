// src/components/HoursBarChart.js
//
// Gráfica de barras de horas con título y navegación (flechas o deslizar:
// deslizar a la izquierda = siguiente, a la derecha = anterior).

import React from 'react'
import { View } from 'react-native'
import { Text, IconButton } from 'react-native-paper'
import { PanGestureHandler, State } from 'react-native-gesture-handler'
import { font, cardStyle, makeStyles } from '../theme'
import { t, useT, dec } from '../i18n'

const MAX_BAR_HEIGHT = 90
const MIN_BAR_HEIGHT = 3

const fmtHours = h => (!h ? '' : Number.isInteger(h) ? String(h) : dec(h, 1))

export default function HoursBarChart({ title, bars = [], onPrev, onNext, testID, color, format = fmtHours, valueKey = 'hours' }) {
  const styles = useStyles()
  useT()
  const max = Math.max(...bars.map(b => b[valueKey]), 1)

  const onHandlerStateChange = ({ nativeEvent }) => {
    if (nativeEvent.oldState !== State.ACTIVE) return
    if (nativeEvent.translationX < -50) onNext?.()
    else if (nativeEvent.translationX > 50) onPrev?.()
  }

  return (
    <View style={styles.card} testID={testID}>
      <View style={styles.header}>
        <IconButton icon="chevron-left" accessibilityLabel={t('Anterior')} onPress={onPrev} />
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        <IconButton icon="chevron-right" accessibilityLabel={t('Siguiente')} onPress={onNext} />
      </View>
      <PanGestureHandler activeOffsetX={[-20, 20]} onHandlerStateChange={onHandlerStateChange}>
        <View style={styles.chart} accessible accessibilityRole="image"
          accessibilityLabel={`${title}: ${bars.map(b => `${b.label} ${b[valueKey] ? format(b[valueKey]) : '0'}`).join(', ')}`}>
          {bars.map((b, i) => (
            <View key={i} style={styles.column}>
              <Text style={styles.value}>{b[valueKey] ? format(b[valueKey]) : ''}</Text>
              <View
                style={[
                  styles.bar,
                  { height: Math.max(MIN_BAR_HEIGHT, (Math.max(0, b[valueKey]) / max) * MAX_BAR_HEIGHT) },
                  color && { backgroundColor: color },
                  !b[valueKey] && styles.barEmpty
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

const useStyles = makeStyles(t => ({
  card:     { ...cardStyle(t), marginBottom: 12, paddingBottom: 14 },
  header:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title:    { fontFamily: font.semibold, fontSize: 15, color: t.colors.onSurface },
  chart:    { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 8 },
  column:   { flex: 1, alignItems: 'center', marginHorizontal: 3 },
  value:    { fontFamily: font.medium, fontSize: 11, color: t.colors.onSurfaceVariant, marginBottom: 3, minHeight: 14 },
  bar:      { width: '68%', maxWidth: 30, backgroundColor: t.colors.primary, borderRadius: 6 },
  barEmpty: { backgroundColor: t.colors.track },
  label:    { fontFamily: font.regular, marginTop: 6, fontSize: 11, color: t.colors.muted }
}))
