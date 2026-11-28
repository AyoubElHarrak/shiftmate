// src/components/AccessibilitySettings.js
//
// Configurar → «Accesibilidad»: tamaño del texto y alto contraste.

import React, { useContext } from 'react'
import { View } from 'react-native'
import { Text, SegmentedButtons, Switch } from 'react-native-paper'
import { AppContext } from '../context/AppContext'
import { a11yConfig } from '../utils/a11y'
import { font, cardStyle, makeStyles } from '../theme'
import { useT } from '../i18n'

export default function AccessibilitySettings() {
  const styles = useStyles()
  const t = useT()
  const { settings, setA11y } = useContext(AppContext)
  const cur = a11yConfig(settings)

  return (
    <View style={styles.section} testID="a11y-settings">
      <Text style={styles.title} accessibilityRole="header">{t('Accesibilidad')}</Text>
      <Text style={styles.label}>{t('Tamaño del texto')}</Text>
      <SegmentedButtons
        value={String(cur.textScale)}
        onValueChange={v => setA11y({ ...cur, textScale: Number(v) })}
        buttons={[
          { value: '1', label: 'A', accessibilityLabel: t('Texto normal') },
          { value: '1.15', label: 'A+', accessibilityLabel: t('Texto grande') },
          { value: '1.3', label: 'A++', accessibilityLabel: t('Texto muy grande') }
        ]}
        style={styles.segmented}
      />
      <View style={styles.row}>
        <Text style={styles.rowLabel}>{t('Alto contraste')}</Text>
        <Switch value={cur.highContrast} onValueChange={highContrast => setA11y({ ...cur, highContrast })}
          accessibilityLabel={t('Alto contraste')} />
      </View>
      <Text style={styles.hint}>{t('La app también funciona con VoiceOver y con el tamaño de texto que elijas en los ajustes del iPhone.')}</Text>
    </View>
  )
}

const useStyles = makeStyles(t => ({
  section:   { ...cardStyle(t), padding: 16, marginTop: 16 },
  title:     { fontFamily: font.semibold, fontSize: 17, color: t.colors.onSurface, marginBottom: 8 },
  label:     { fontFamily: font.medium, fontSize: 14, color: t.colors.onSurface, marginBottom: 6 },
  segmented: { marginBottom: 8 },
  row:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 4 },
  rowLabel:  { fontFamily: font.regular, color: t.colors.onSurface, flex: 1 },
  hint:      { fontFamily: font.regular, color: t.colors.muted, fontSize: 13, marginTop: 6 }
}))
