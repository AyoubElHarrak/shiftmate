// src/components/GuideBar.js
//
// Barra de la guía en curso, encima de las pestañas: qué hacer en este paso
// y botones para ir al anterior, al siguiente o volver a la pantalla del paso.

import React from 'react'
import { View } from 'react-native'
import { Text, Button, IconButton } from 'react-native-paper'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { useGuide, currentStep, moveGuide, stopGuide, goToStep } from '../utils/guide'
import { font, cardStyle, makeStyles } from '../theme'
import { useT } from '../i18n'

export default function GuideBar({ navigation }) {
  const styles = useStyles()
  const t = useT()
  const cur = currentStep(useGuide())
  if (!cur) return null
  const { guide, step, index, total } = cur
  const last = index === total - 1
  const move = delta => {
    const next = moveGuide(delta)
    if (next) goToStep(navigation, next)
  }

  return (
    <View style={styles.wrap} testID="guide-bar" accessibilityLiveRegion="polite">
      <View style={styles.bar}>
        <View style={styles.head}>
          <MaterialCommunityIcons name={guide.icon} size={18} style={styles.icon} />
          <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
            {t(guide.title)} · {t('Paso {n} de {total}', { n: index + 1, total })}
          </Text>
          <IconButton icon="close" size={18} style={styles.close} accessibilityLabel={t('Cerrar la guía')} onPress={stopGuide} />
        </View>
        <Text style={styles.text}>{t(step.text)}</Text>
        <View style={styles.actions}>
          <Button compact icon="map-marker-outline" onPress={() => goToStep(navigation, cur)} accessibilityLabel={t('Llévame allí')}>
            {t('Llévame allí')}
          </Button>
          <View style={styles.flex} />
          {index > 0 && <Button compact onPress={() => move(-1)}>{t('Anterior')}</Button>}
          <Button compact mode="contained" onPress={() => move(1)} testID="guide-next">
            {last ? t('Terminar') : t('Siguiente')}
          </Button>
        </View>
      </View>
    </View>
  )
}

const useStyles = makeStyles(t => ({
  wrap:    { paddingHorizontal: 12, paddingBottom: 8, backgroundColor: 'transparent' },
  bar:     { ...cardStyle(t), padding: 12, paddingTop: 6, borderColor: t.colors.primary, borderWidth: 1.5 },
  head:    { flexDirection: 'row', alignItems: 'center' },
  icon:    { color: t.colors.primary, marginRight: 6 },
  title:   { flex: 1, fontFamily: font.semibold, fontSize: 13, color: t.colors.primary },
  close:   { margin: 0 },
  text:    { fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: t.colors.onSurface },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 4 },
  flex:    { flex: 1 }
}))
