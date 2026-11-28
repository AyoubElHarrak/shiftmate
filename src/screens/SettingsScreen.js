// src/screens/SettingsScreen.js
//
// Pestaña «Configurar»: ajustes del usuario (festivos de su comunidad,
// vacaciones, copia de seguridad…). Los perfiles de trabajo están en «Perfil».

import React, { useEffect, useRef } from 'react'
import { View, ScrollView } from 'react-native'
import { useRoute } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import ScreenHeader from '../components/ScreenHeader'
import HolidaySettings from '../components/HolidaySettings'
import VacationSettings from '../components/VacationSettings'
import BackupSettings from '../components/BackupSettings'
import ReminderSettings from '../components/ReminderSettings'
import { makeStyles } from '../theme'
import { useT } from '../i18n'
import LanguageSettings from '../components/LanguageSettings'
import TaxSettings from '../components/TaxSettings'
import AccessibilitySettings from '../components/AccessibilitySettings'
import WorkLimitsSettings from '../components/WorkLimitsSettings'
import WhatCanIDo from '../components/WhatCanIDo'

export default function SettingsScreen() {
  const insets = useSafeAreaInsets()
  const styles = useStyles()
  const t = useT()
  const route = useRoute()
  const scroll = useRef(null)
  const positions = useRef({})
  // Cada sección guarda dónde está para que una guía pueda llevarte a ella
  const at = key => ({ onLayout: e => { positions.current[key] = e.nativeEvent.layout.y } })

  useEffect(() => {
    const key = route.params?.guideOpen
    if (!key) return
    // Espera a que se pinte la pantalla antes de bajar
    const id = setTimeout(() => {
      const y = positions.current[key]
      if (y != null) scroll.current?.scrollTo({ y: Math.max(0, y - 8), animated: true })
    }, 150)
    return () => clearTimeout(id)
  }, [route.params?.guideTs])

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView ref={scroll} contentContainerStyle={styles.container}>
        <ScreenHeader title={t('Configurar')} subtitle={t('Idioma, accesibilidad, festivos, IRPF, avisos y copias')} />
        <View {...at('guides')}><WhatCanIDo /></View>
        <LanguageSettings />
        <AccessibilitySettings />
        <View {...at('holidays')}><HolidaySettings /></View>
        <View {...at('vacation')}><VacationSettings /></View>
        <View {...at('tax')}><TaxSettings /></View>
        <View {...at('limits')}><WorkLimitsSettings /></View>
        <View {...at('reminder')}><ReminderSettings /></View>
        <View {...at('backup')}><BackupSettings /></View>
      </ScrollView>
    </View>
  )
}

const useStyles = makeStyles(t => ({
  screen:    { flex: 1, backgroundColor: t.colors.background },
  container: { padding: 16, paddingBottom: 32 }
}))
