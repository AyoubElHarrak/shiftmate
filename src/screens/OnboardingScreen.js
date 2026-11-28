// src/screens/OnboardingScreen.js
//
// Tres pantallas de bienvenida. Al terminar (o al saltarlas) se guarda
// 'hasOnboarded' y se va a la app; si aún no hay perfiles, a Configurar.

import React, { useContext, useState } from 'react'
import { View, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, Text } from 'react-native-paper'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppContext } from '../context/AppContext'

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
  const { jobs } = useContext(AppContext)
  const [index, setIndex] = useState(0)
  const slide = SLIDES[index]
  const last = index === SLIDES.length - 1

  const finish = async () => {
    await AsyncStorage.setItem('hasOnboarded', 'true')
    navigation.replace('Main', jobs.length === 0 ? { screen: 'Configurar' } : undefined)
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.top}>
        {!last && <Button onPress={finish}>Saltar</Button>}
      </View>
      <View style={styles.body}>
        <MaterialCommunityIcons name={slide.icon} size={96} color="#3B82F6" />
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.text}>{slide.text}</Text>
      </View>
      <View style={styles.dots}>
        {SLIDES.map((_, i) => <View key={i} style={[styles.dot, i === index && styles.dotActive]} />)}
      </View>
      <Button mode="contained" style={styles.button} contentStyle={styles.buttonContent}
        onPress={() => (last ? finish() : setIndex(i => i + 1))}>
        {last ? 'Comenzar' : 'Siguiente'}
      </Button>
    </View>
  )
}

const styles = StyleSheet.create({
  container:     { flex: 1, padding: 24, backgroundColor: '#fff' },
  top:           { height: 48, alignItems: 'flex-end', justifyContent: 'center' },
  body:          { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title:         { fontSize: 24, fontWeight: '600', textAlign: 'center', marginTop: 24, marginBottom: 12 },
  text:          { fontSize: 16, textAlign: 'center', color: '#4B5563', lineHeight: 22, maxWidth: 360 },
  dots:          { flexDirection: 'row', justifyContent: 'center', marginBottom: 24 },
  dot:           { width: 8, height: 8, borderRadius: 4, backgroundColor: '#D1D5DB', marginHorizontal: 4 },
  dotActive:     { backgroundColor: '#3B82F6', width: 20 },
  button:        { marginBottom: 24, borderRadius: 28 },
  buttonContent: { height: 52 }
})
