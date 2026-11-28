// src/screens/OnboardingScreen.js
//
// Bienvenida en un minuto: una pantalla de presentación y otra para elegir
// el convenio o sector. Al elegirlo se crea el perfil con sus cifras y se va
// directo a Fichar; todo lo demás se ajusta después en Perfil. También se
// puede saltar y configurarlo más tarde.

import React, { useContext, useState } from 'react'
import { View, ScrollView } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, Text, useTheme } from 'react-native-paper'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppContext } from '../context/AppContext'
import { jobFromConvenio } from '../data/convenios'
import ConvenioList from '../components/ConvenioList'
import { font, makeStyles } from '../theme'
import { useT } from '../i18n'

export default function OnboardingScreen({ navigation }) {
  const insets = useSafeAreaInsets()
  const theme  = useTheme()
  const styles = useStyles()
  const { jobs, addJob } = useContext(AppContext)
  const [step, setStep] = useState(0)
  const t = useT()

  const finish = async screen => {
    await AsyncStorage.setItem('hasOnboarded', 'true')
    navigation.replace('Main', screen ? { screen } : undefined)
  }

  const choose = convenio => {
    addJob(jobFromConvenio(convenio, { name: t(convenio.sector) }))
    // Con cifras se puede fichar ya; una plantilla necesita el sueldo primero
    finish(convenio.status === 'plantilla' ? 'Perfil' : 'Fichar')
  }

  if (step === 0) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={styles.body}>
          <View style={styles.iconCircle}>
            <MaterialCommunityIcons name="briefcase-clock-outline" size={72} color={theme.colors.primary} />
          </View>
          <Text style={styles.title}>{t('Bienvenido a ShiftMate')}</Text>
          <Text style={styles.text}>{t('Ficha tus turnos y mira cuánto vas a cobrar, con nocturnidad, festivos y pagas extra. Tus datos se quedan en tu teléfono.')}</Text>
        </View>
        <Button mode="contained" style={styles.button} contentStyle={styles.buttonContent} labelStyle={styles.buttonLabel}
          onPress={() => (jobs.length ? finish() : setStep(1))}>
          {t('Empezar')}
        </Button>
      </View>
    )
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Text style={styles.stepTitle} accessibilityRole="header">{t('¿Dónde trabajas?')}</Text>
      <Text style={styles.stepText}>{t('Elige tu convenio y rellenamos el sueldo y los pluses. Podrás cambiarlos cuando quieras en Perfil.')}</Text>
      <ScrollView style={styles.list} contentContainerStyle={{ paddingBottom: 16 }}>
        <ConvenioList onSelect={choose} showSources={false} />
      </ScrollView>
      <Button style={styles.later} onPress={() => finish('Perfil')}>{t('Lo configuro después')}</Button>
    </View>
  )
}

const useStyles = makeStyles(t => ({
  container:     { flex: 1, padding: 24, backgroundColor: t.colors.background },
  body:          { flex: 1, alignItems: 'center', justifyContent: 'center' },
  iconCircle:    { width: 148, height: 148, borderRadius: 74, backgroundColor: t.colors.primaryContainer, alignItems: 'center', justifyContent: 'center' },
  title:         { fontFamily: font.bold, fontSize: 28, lineHeight: 34, color: t.colors.onSurface, textAlign: 'center', marginTop: 32, marginBottom: 12, letterSpacing: -0.5 },
  text:          { fontFamily: font.regular, fontSize: 16, textAlign: 'center', color: t.colors.onSurfaceVariant, lineHeight: 24, maxWidth: 360 },
  stepTitle:     { fontFamily: font.bold, fontSize: 26, lineHeight: 32, color: t.colors.onSurface, marginTop: 16, letterSpacing: -0.5 },
  stepText:      { fontFamily: font.regular, fontSize: 15, color: t.colors.onSurfaceVariant, lineHeight: 22, marginTop: 6, marginBottom: 16 },
  list:          { flex: 1 },
  later:         { marginVertical: 8 },
  button:        { marginBottom: 24, borderRadius: 16 },
  buttonContent: { height: 56 },
  buttonLabel:   { fontFamily: font.semibold, fontSize: 16 }
}))
