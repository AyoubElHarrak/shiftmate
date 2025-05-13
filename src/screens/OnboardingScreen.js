import React from 'react'
import { View, StyleSheet } from 'react-native'
import { Button, Text } from 'react-native-paper'
import AsyncStorage from '@react-native-async-storage/async-storage'

export default function OnboardingScreen({ navigation }) {
  const finishOnboarding = async () => {
    await AsyncStorage.setItem('hasOnboarded', 'true')
    navigation.replace('Main')
  }

  return (
    <View style={styles.container}>
      {/* Aquí tu carrusel/tutorial */}
      <Text style={styles.title}>Bienvenido a ShiftMate</Text>
      <Text style={styles.subtitle}>
        Controla tus horas y cobra lo que mereces
      </Text>
      {/* …más slides… */}
      <Button
        mode="contained"
        onPress={finishOnboarding}
        style={styles.button}
      >
        Comenzar
      </Button>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex:1, padding:24, justifyContent:'center', backgroundColor:'#fff' },
  title:     { fontSize:24, fontWeight:'600', textAlign:'center', marginBottom:12 },
  subtitle:  { fontSize:16, textAlign:'center', marginBottom:24 },
  button:    { marginTop:16 }
})
