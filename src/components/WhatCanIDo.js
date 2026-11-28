// src/components/WhatCanIDo.js
//
// Configurar → «¿Qué cosas puedo hacer?»: lista de guías. Al elegir una te
// lleva al primer paso y la barra de la guía te acompaña hasta el final.

import React from 'react'
import { View, Pressable } from 'react-native'
import { Text } from 'react-native-paper'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { useNavigation } from '@react-navigation/native'
import { GUIDES } from '../data/guides'
import { startGuide, goToStep } from '../utils/guide'
import { font, cardStyle, makeStyles } from '../theme'
import { useT } from '../i18n'

export default function WhatCanIDo() {
  const styles = useStyles()
  const t = useT()
  const navigation = useNavigation()
  const start = id => goToStep(navigation, startGuide(id))

  return (
    <View style={styles.section} testID="what-can-i-do">
      <Text style={styles.title} accessibilityRole="header">{t('¿Qué cosas puedo hacer?')}</Text>
      <Text style={styles.hint}>{t('Elige una guía y te llevamos paso a paso a cada pantalla.')}</Text>
      {GUIDES.map((g, i) => (
        <Pressable key={g.id} onPress={() => start(g.id)} testID={`guide-${g.id}`}
          accessibilityRole="button" accessibilityLabel={`${t(g.title)}. ${t(g.summary)}`}
          style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && styles.pressed]}>
          <View style={[styles.iconWrap, i === 0 && styles.iconMain]}>
            <MaterialCommunityIcons name={g.icon} size={22} style={i === 0 ? styles.iconOnMain : styles.icon} />
          </View>
          <View style={styles.texts}>
            <Text style={styles.name}>{t(g.title)}</Text>
            <Text style={styles.summary}>{t(g.summary)}</Text>
            <Text style={styles.steps}>{g.steps.length === 1 ? t('1 paso') : t('{n} pasos', { n: g.steps.length })}</Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} style={styles.chevron} />
        </Pressable>
      ))}
    </View>
  )
}

const useStyles = makeStyles(t => ({
  section:    { ...cardStyle(t), padding: 16, marginBottom: 16 },
  title:      { fontFamily: font.semibold, fontSize: 17, color: t.colors.onSurface },
  hint:       { fontFamily: font.regular, color: t.colors.muted, fontSize: 13, marginTop: 4, marginBottom: 4 },
  row:        { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  divider:    { borderTopWidth: 1, borderTopColor: t.colors.outlineVariant },
  pressed:    { opacity: 0.6 },
  iconWrap:   { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surfaceVariant, marginRight: 12 },
  iconMain:   { backgroundColor: t.colors.primary },
  icon:       { color: t.colors.primary },
  iconOnMain: { color: t.colors.onPrimary },
  texts:      { flex: 1 },
  name:       { fontFamily: font.medium, fontSize: 15, color: t.colors.onSurface },
  summary:    { fontFamily: font.regular, fontSize: 13, color: t.colors.muted, marginTop: 1 },
  steps:      { fontFamily: font.regular, fontSize: 12, color: t.colors.primary, marginTop: 2 },
  chevron:    { color: t.colors.muted }
}))
