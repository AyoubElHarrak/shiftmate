// src/components/PayCompositionChart.js
//
// De dónde sale el bruto del año: una barra apilada (sueldo base, pluses,
// conceptos y pagas extra) y debajo la leyenda con importe y porcentaje de
// cada parte, que hace también de tabla.

import React from 'react'
import { View } from 'react-native'
import { Text, useTheme } from 'react-native-paper'
import { font, cardStyle, makeStyles } from '../theme'

// Paleta categórica validada (orden fijo, cada parte siempre con su color)
const COLORS = {
  light: { base: '#257de0', night: '#f47230', holiday: '#00b894', overtime: '#f2a600', extras: '#ee7fac', extraPay: '#008a17' },
  dark:  { base: '#338ced', night: '#e76624', holiday: '#00a888', overtime: '#d28e05', extras: '#e24d8b', extraPay: '#0aac23' }
}

export default function PayCompositionChart({ title, composition, labels, money, testID }) {
  const theme  = useTheme()
  const styles = useStyles()
  const colors = theme.dark ? COLORS.dark : COLORS.light
  const pct = s => (s > 0 && s < 0.005 ? '<1 %' : `${Math.round(s * 100)} %`)
  if (!composition.total) return null

  return (
    <View style={styles.card} testID={testID}>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      {composition.plusShare > 0 && (
        <Text style={styles.headline}>
          <Text style={styles.headlineValue}>{pct(composition.plusShare)}</Text> {labels.plusShare}
        </Text>
      )}
      <View style={styles.bar} accessibilityRole="image"
        accessibilityLabel={composition.parts.map(p => `${labels[p.key]} ${pct(p.share)}`).join(', ')}>
        {composition.parts.map((p, i) => (
          <View key={p.key} style={[styles.segment, {
            flex: p.share,
            backgroundColor: colors[p.key],
            marginLeft: i ? 2 : 0
          }]} />
        ))}
      </View>
      {composition.parts.map(p => (
        <View key={p.key} style={styles.legendRow}>
          <View style={[styles.swatch, { backgroundColor: colors[p.key] }]} />
          <Text style={styles.legendLabel}>{labels[p.key]}</Text>
          <Text style={styles.legendValue}>{money(p.amount)}</Text>
          <Text style={styles.legendPct}>{pct(p.share)}</Text>
        </View>
      ))}
    </View>
  )
}

const useStyles = makeStyles(t => ({
  card:          { ...cardStyle(t), padding: 16, marginBottom: 12 },
  title:         { fontFamily: font.semibold, fontSize: 15, color: t.colors.onSurface, marginBottom: 4 },
  headline:      { fontFamily: font.regular, fontSize: 13, color: t.colors.muted, marginBottom: 12 },
  headlineValue: { fontFamily: font.bold, fontSize: 15, color: t.colors.onSurface },
  bar:           { flexDirection: 'row', height: 14, borderRadius: 4, overflow: 'hidden', marginBottom: 12 },
  segment:       { height: 14 },
  legendRow:     { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  swatch:        { width: 10, height: 10, borderRadius: 3, marginRight: 8 },
  legendLabel:   { flex: 1, fontFamily: font.regular, color: t.colors.onSurfaceVariant },
  legendValue:   { fontFamily: font.medium, color: t.colors.onSurface, fontVariant: ['tabular-nums'], marginLeft: 8 },
  legendPct:     { width: 48, textAlign: 'right', fontFamily: font.regular, color: t.colors.muted, fontVariant: ['tabular-nums'] }
}))
