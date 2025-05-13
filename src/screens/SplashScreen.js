// src/screens/SplashScreen.js

import React, { useEffect } from 'react'
import { View, Image, StyleSheet, ActivityIndicator } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'

export default function SplashScreen({ navigation }) {
  useEffect(() => {
    ;(async () => {
      const onboarded = await AsyncStorage.getItem('hasOnboarded')
      setTimeout(() => {
        navigation.replace(onboarded === 'true' ? 'Main' : 'Onboarding')
      }, 2000)
    })()
  }, [navigation])

  return (
    <View style={styles.container}>
      <Image
        source={require('../../assets/splash.png')}
        style={styles.logo}
      />
      <ActivityIndicator size="large" color="#3B82F6" style={{ marginTop: 16 }} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex:           1,
    alignItems:     'center',
    justifyContent: 'center',
    backgroundColor:'#fff'
  },
  logo: {
    width:      200,
    height:     200,
    resizeMode: 'contain'
  }
})
