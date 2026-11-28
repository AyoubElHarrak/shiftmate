// src/screens/SplashScreen.js

import React, { useEffect, useContext } from 'react'
import { View, Image, StyleSheet, ActivityIndicator } from 'react-native'
import { useTheme } from 'react-native-paper'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppContext } from '../context/AppContext'

const MIN_SPLASH_MS = 600

// Espera a que se carguen los datos (y un mínimo breve para que no parpadee)
// y va a la bienvenida la primera vez, o directamente a la app.
export default function SplashScreen({ navigation }) {
  const { loaded } = useContext(AppContext)
  const theme = useTheme()

  useEffect(() => {
    if (!loaded) return
    let cancelled = false
    const started = Date.now()
    ;(async () => {
      const onboarded = await AsyncStorage.getItem('hasOnboarded')
      const wait = Math.max(0, MIN_SPLASH_MS - (Date.now() - started))
      setTimeout(() => {
        if (!cancelled) navigation.replace(onboarded === 'true' ? 'Main' : 'Onboarding')
      }, wait)
    })()
    return () => { cancelled = true }
  }, [loaded, navigation])

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Image
        source={require('../../assets/splash.png')}
        style={styles.logo}
      />
      <ActivityIndicator size="large" color={theme.colors.primary} style={{ marginTop: 16 }} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex:           1,
    alignItems:     'center',
    justifyContent: 'center'
  },
  logo: {
    width:      200,
    height:     200,
    resizeMode: 'contain'
  }
})
