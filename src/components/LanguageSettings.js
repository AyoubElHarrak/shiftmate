// src/components/LanguageSettings.js
//
// Idioma de la app (español, inglés o catalán).

import React, { useContext } from 'react'
import { View } from 'react-native'
import { Text, SegmentedButtons } from 'react-native-paper'
import { AppContext } from '../context/AppContext'
import { LANGUAGES, getLanguage, useT } from '../i18n'
import { font, cardStyle, makeStyles } from '../theme'

export default function LanguageSettings() {
  const styles = useStyles()
  const t = useT()
  const { setLanguagePref } = useContext(AppContext)
  return (
    <View style={styles.section} testID="language-settings">
      <Text style={styles.title} accessibilityRole="header">{t('Idioma')}</Text>
      <SegmentedButtons
        value={getLanguage()}
        onValueChange={setLanguagePref}
        buttons={LANGUAGES.map(l => ({ value: l.code, label: l.name, accessibilityLabel: l.name }))}
      />
    </View>
  )
}

const useStyles = makeStyles(t => ({
  section: { ...cardStyle(t), padding: 16, marginTop: 16 },
  title:   { fontFamily: font.semibold, fontSize: 17, color: t.colors.onSurface, marginBottom: 10 }
}))
