// src/navigation/MainTabs.js

import React from 'react'
import { Platform, StyleSheet } from 'react-native'
import { createBottomTabNavigator, BottomTabBar } from '@react-navigation/bottom-tabs'
import { MaterialCommunityIcons }    from '@expo/vector-icons'
import { useTheme } from 'react-native-paper'

import CalendarScreen      from '../screens/CalendarScreen'
import PunchScreen         from '../screens/PunchScreen'
import SummaryScreen       from '../screens/SummaryScreen'
import ProfileScreen       from '../screens/ProfileScreen'
import SettingsScreen      from '../screens/SettingsScreen'
import { font } from '../theme'
import { useT } from '../i18n'
import GuideBar from '../components/GuideBar'

const Tab = createBottomTabNavigator()

// Icono relleno en la pestaña activa, de contorno en las demás
const ICONS = {
  Calendario: ['calendar-month', 'calendar-month-outline'],
  Fichar:     ['clock', 'clock-outline'],
  Resumen:    ['chart-box', 'chart-box-outline'],
  Perfil:     ['briefcase', 'briefcase-outline'],
  Configurar: ['cog', 'cog-outline']
}

export default function MainTabs() {
  const theme = useTheme()
  const t = useT()
  return (
    <Tab.Navigator
      initialRouteName="Calendario"
      // La barra de la guía («¿Qué cosas puedo hacer?») va justo encima de las pestañas
      tabBar={props => (
        <>
          <GuideBar navigation={props.navigation} />
          <BottomTabBar {...props} />
        </>
      )}
      screenOptions={({ route }) => ({
        headerShown: false,
        // Transición suave entre pestañas; las que no se ven no se repintan
        // cuando cambian los datos (más fluidez con muchos turnos)
        animation: 'fade',
        freezeOnBlur: true,
        tabBarActiveTintColor:   theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor:  theme.colors.outlineVariant,
          borderTopWidth:  StyleSheet.hairlineWidth,
          // En web la barra no suma la zona segura (la pone el CSS), así que
          // le damos alto suficiente para que el texto no se corte
          ...(Platform.OS === 'web' ? { height: 64, paddingTop: 4, paddingBottom: 4 } : null)
        },
        tabBarLabelStyle: { fontFamily: font.medium, fontSize: 11, lineHeight: 14 },
        tabBarIcon: ({ color, size, focused }) => {
          const [on, off] = ICONS[route.name] || ['help-circle', 'help-circle-outline']
          return <MaterialCommunityIcons name={focused ? on : off} size={size} color={color} />
        }
      })}
    >
      <Tab.Screen name="Calendario" component={CalendarScreen}     options={{ title: t('Calendario') }} />
      <Tab.Screen name="Fichar"     component={PunchScreen}        options={{ title: t('Fichar') }} />
      <Tab.Screen name="Resumen"    component={SummaryScreen}      options={{ title: t('Resumen') }} />
      <Tab.Screen name="Perfil"     component={ProfileScreen}      options={{ title: t('Perfil') }} />
      <Tab.Screen name="Configurar" component={SettingsScreen}     options={{ title: t('Configurar') }} />
    </Tab.Navigator>
  )
}
