// src/components/WebSafeArea.js
//
// Zonas seguras en la versión web (app añadida a la pantalla de inicio del iPhone).
// En web el hueco del notch / reloj y el de la barra de inicio los reserva el
// CSS de public/index.html con env(safe-area-inset-*), que es lo más fiable en
// Safari. Por eso aquí la app recibe márgenes 0: así no se suma dos veces y el
// contenido nunca se mete debajo de la barra de estado ni de la barra de abajo.
// En iPhone/Android nativos se usa el SafeAreaProvider normal.

import React, { useMemo } from 'react'
import { Platform, useWindowDimensions } from 'react-native'
import {
  SafeAreaProvider,
  SafeAreaFrameContext,
  SafeAreaInsetsContext
} from 'react-native-safe-area-context'

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 }

function WebInsets({ children }) {
  const { width, height } = useWindowDimensions()
  const frame = useMemo(() => ({ x: 0, y: 0, width, height }), [width, height])
  return (
    <SafeAreaFrameContext.Provider value={frame}>
      <SafeAreaInsetsContext.Provider value={NO_INSETS}>
        {children}
      </SafeAreaInsetsContext.Provider>
    </SafeAreaFrameContext.Provider>
  )
}

export default function AppSafeArea({ children }) {
  return Platform.OS === 'web'
    ? <WebInsets>{children}</WebInsets>
    : <SafeAreaProvider>{children}</SafeAreaProvider>
}
