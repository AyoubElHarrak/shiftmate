// src/navigation/AppNavigator.js

import 'react-native-gesture-handler'
import React from 'react'
import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { useTheme } from 'react-native-paper'
import { navigationTheme } from '../theme'

import SplashScreen     from '../screens/SplashScreen'
import OnboardingScreen from '../screens/OnboardingScreen'
import MainTabs         from './MainTabs'

const Stack = createNativeStackNavigator()

export default function AppNavigator() {
  const theme = useTheme()
  return (
    <NavigationContainer theme={navigationTheme(theme)}>
      <Stack.Navigator initialRouteName="Splash">
        <Stack.Screen name="Splash"     component={SplashScreen}     options={{ headerShown:false }} />
        <Stack.Screen name="Onboarding" component={OnboardingScreen} options={{ headerShown:false }} />
        <Stack.Screen name="Main"       component={MainTabs}         options={{ headerShown:false }} />
      </Stack.Navigator>
    </NavigationContainer>
  )
}
