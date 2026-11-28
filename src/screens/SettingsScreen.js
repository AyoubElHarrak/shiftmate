// src/screens/SettingsScreen.js
//
// Pestaña «Configurar»: ajustes del usuario (festivos de su comunidad,
// vacaciones, copia de seguridad…). Los perfiles de trabajo están en «Perfil».

import React from 'react'
import { View, ScrollView } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import ScreenHeader from '../components/ScreenHeader'
import HolidaySettings from '../components/HolidaySettings'
import VacationSettings from '../components/VacationSettings'
import BackupSettings from '../components/BackupSettings'
import ReminderSettings from '../components/ReminderSettings'
import { makeStyles } from '../theme'

export default function SettingsScreen() {
  const insets = useSafeAreaInsets()
  const styles = useStyles()
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader title="Configurar" subtitle="Festivos, vacaciones, avisos y copias" />
        <HolidaySettings />
        <VacationSettings />
        <ReminderSettings />
        <BackupSettings />
      </ScrollView>
    </View>
  )
}

const useStyles = makeStyles(t => ({
  screen:    { flex: 1, backgroundColor: t.colors.background },
  container: { padding: 16, paddingBottom: 32 }
}))
