// src/screens/OnboardingScreen.js
//
// Tres pantallas de bienvenida. Al terminar (o al saltarlas) se guarda
// 'hasOnboarded' y se va a la app; si aún no hay perfiles, a Perfil.

import React, { useContext, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, Text, useTheme } from 'react-native-paper'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppContext } from '../context/AppContext'
import { font, makeStyles } from '../theme'
import { useT } from '../i18n'

const SLIDES = [
  {
    icon: 'briefcase-clock-outline',
    title: 'Bienvenido a ShiftMate',
    text: 'Controla tus horas y cobra lo que mereces, aunque tengas horarios irregulares o varios trabajos.'
  },
  {
    icon: 'cash-multiple',
    title: 'Configura tu sueldo',
    text: 'Crea un perfil por trabajo con tu salario por hora, los pluses de nocturnidad y festivos, y tus retenciones.'
  },
  {
    icon: 'clock-check-outline',
    title: 'Ficha y revisa',
    text: 'Ficha la entrada y la salida en tiempo real o añade turnos en el calendario. Consulta tu nómina estimada y expórtala a CSV.'
  }
]

export default function OnboardingScreen({ navigation }) {
  const insets = useSafeAreaInsets()
  const theme  = useTheme()
  const styles = useStyles()
  const { jobs } = useContext(AppContext)
  const [index, setIndex] = useState(0)
  const t = useT()
  const slide = SLIDES[index]
  const last = index === SLIDES.length - 1

  const finish = async () => {
    await AsyncStorage.setItem('hasOnboarded', 'true')
    navigation.replace('Main', jobs.length === 0 ? { screen: 'Perfil' } : undefined)
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.top}>
        {!last && <Button onPress={finish}>{t('Saltar')}</Button>}
      </View>
      <View style={styles.body}>
        <View style={styles.iconCircle}>
          <MaterialCommunityIcons name={slide.icon} size={72} color={theme.colors.primary} />
        </View>
        <Text style={styles.title}>{t(slide.title)}</Text>
        <Text style={styles.text}>{t(slide.text)}</Text>
      </View>
      <View style={styles.dots}>
        {SLIDES.map((_, i) => <View key={i} style={[styles.dot, i === index && styles.dotActive]} />)}
      </View>
      <Button mode="contained" style={styles.button} contentStyle={styles.buttonContent} labelStyle={styles.buttonLabel}
        onPress={() => (last ? finish() : setIndex(i => i + 1))}>
        {last ? t('Comenzar') : t('Siguiente')}
      </Button>
    </View>
  )
}

const useStyles = makeStyles(t => ({
  container:     { flex: 1, padding: 24, backgroundColor: t.colors.background },
  top:           { height: 48, alignItems: 'flex-end', justifyContent: 'center' },
  body:          { flex: 1, alignItems: 'center', justifyContent: 'center' },
  iconCircle:    { width: 148, height: 148, borderRadius: 74, backgroundColor: t.colors.primaryContainer, alignItems: 'center', justifyContent: 'center' },
  title:         { fontFamily: font.bold, fontSize: 28, lineHeight: 34, color: t.colors.onSurface, textAlign: 'center', marginTop: 32, marginBottom: 12, letterSpacing: -0.5 },
  text:          { fontFamily: font.regular, fontSize: 16, textAlign: 'center', color: t.colors.onSurfaceVariant, lineHeight: 24, maxWidth: 360 },
  dots:          { flexDirection: 'row', justifyContent: 'center', marginBottom: 24 },
  dot:           { width: 8, height: 8, borderRadius: 4, backgroundColor: t.colors.outline, marginHorizontal: 4 },
  dotActive:     { backgroundColor: t.colors.primary, width: 24 },
  button:        { marginBottom: 24, borderRadius: 16 },
  buttonContent: { height: 56 },
  buttonLabel:   { fontFamily: font.semibold, fontSize: 16 }
}))
