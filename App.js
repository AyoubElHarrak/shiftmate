// App.js

// 1) react-native-gesture-handler siempre primero
import 'react-native-gesture-handler'

import React from 'react'
import { useColorScheme } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { Provider as PaperProvider } from 'react-native-paper'
import { StatusBar } from 'expo-status-bar'
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold
} from '@expo-google-fonts/inter'
import { AppProvider } from './src/context/AppContext'
import AppNavigator from './src/navigation/AppNavigator'
import { lightTheme, darkTheme } from './src/theme'

// 2) Traducciones para react-native-paper-dates
import { es, registerTranslation } from 'react-native-paper-dates'
registerTranslation('es', es)

export default function App() {
  const scheme = useColorScheme()
  const theme  = scheme === 'dark' ? darkTheme : lightTheme
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold })

  // Si las fuentes fallan seguimos con la del sistema
  if (!fontsLoaded && !fontError) return null

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <SafeAreaProvider>
        <AppProvider>
          <PaperProvider theme={theme}>
            <StatusBar style={theme.dark ? 'light' : 'dark'} />
            <AppNavigator />
          </PaperProvider>
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
