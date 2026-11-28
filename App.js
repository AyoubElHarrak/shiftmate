// App.js

// 1) react-native-gesture-handler siempre primero
import 'react-native-gesture-handler'

import React, { useContext, useMemo } from 'react'
import { useColorScheme } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import AppSafeArea from './src/components/WebSafeArea'
import { Provider as PaperProvider } from 'react-native-paper'
import { StatusBar } from 'expo-status-bar'
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold
} from '@expo-google-fonts/inter'
import { AppProvider, AppContext } from './src/context/AppContext'
import AppNavigator from './src/navigation/AppNavigator'
import { buildTheme } from './src/theme'
import { a11yConfig } from './src/utils/a11y'

// 2) Traducciones para react-native-paper-dates
import { es, registerTranslation } from 'react-native-paper-dates'
registerTranslation('es', es)

// Tema según el modo del teléfono y los ajustes de accesibilidad
function ThemedApp() {
  const scheme = useColorScheme()
  const { settings } = useContext(AppContext)
  const a11y = a11yConfig(settings)
  const theme = useMemo(
    () => buildTheme(scheme === 'dark', { textScale: a11y.textScale, contrast: a11y.highContrast }),
    [scheme, a11y.textScale, a11y.highContrast]
  )
  return (
    <PaperProvider theme={theme}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <AppNavigator />
    </PaperProvider>
  )
}

export default function App() {
  const scheme = useColorScheme()
  const background = scheme === 'dark' ? '#0B0E14' : '#F4F5F9'
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold })

  // Si las fuentes fallan seguimos con la del sistema
  if (!fontsLoaded && !fontError) return null

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: background }}>
      <AppSafeArea>
        <AppProvider>
          <ThemedApp />
        </AppProvider>
      </AppSafeArea>
    </GestureHandlerRootView>
  )
}
