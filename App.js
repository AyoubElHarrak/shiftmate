// App.js

// 1) react-native-gesture-handler siempre primero
import 'react-native-gesture-handler'

import React from 'react'
import 'react-native-get-random-values'       // ◀︎ aquí el polyfill
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { Provider as PaperProvider } from 'react-native-paper'
import { AppProvider } from './src/context/AppContext'
import AppNavigator from './src/navigation/AppNavigator'

// 2) Traducciones para react-native-paper-dates
import { es, registerTranslation } from 'react-native-paper-dates'
registerTranslation('es', es)

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppProvider>
        <PaperProvider>
          <AppNavigator />
        </PaperProvider>
      </AppProvider>
    </GestureHandlerRootView>
  )
}
