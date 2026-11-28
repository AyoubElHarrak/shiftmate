// src/components/ScreenHeader.js
//
// Título grande de cada pantalla, con subtítulo y acción opcional a la derecha.

import React from 'react'
import { View } from 'react-native'
import { Text } from 'react-native-paper'
import { font, makeStyles } from '../theme'

export default function ScreenHeader({ title, subtitle, right }) {
  const styles = useStyles()
  return (
    <View style={styles.header}>
      <View style={styles.texts}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {right}
    </View>
  )
}

const useStyles = makeStyles(t => ({
  header:   { flexDirection: 'row', alignItems: 'center', paddingTop: 8, marginBottom: 16 },
  texts:    { flex: 1 },
  title:    { fontFamily: font.bold, fontSize: 30, lineHeight: 36, color: t.colors.onSurface, letterSpacing: -0.5 },
  subtitle: { fontFamily: font.regular, fontSize: 15, color: t.colors.muted, marginTop: 2 }
}))
