// src/navigation/MainTabs.js

import React from 'react'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { MaterialCommunityIcons } from '@expo/vector-icons'

import CalendarScreen      from '../screens/CalendarScreen'
import PunchScreen         from '../screens/PunchScreen'
import SummaryScreen       from '../screens/SummaryScreen'
import SalaryConfigScreen  from '../screens/SalaryConfigScreen'

const Tab = createBottomTabNavigator()

export default function MainTabs() {
  return (
    <Tab.Navigator
      initialRouteName="Calendario"
      screenOptions={({ route }) => ({
        // Habilitamos el header en las pestañas, para que se vean los menus de selección de perfil
        headerShown: true,
        tabBarActiveTintColor:   '#3B82F6',
        tabBarInactiveTintColor: '#6B7280',
        tabBarIcon: ({ color, size }) => {
          let iconName = 'help-circle'
          switch (route.name) {
            case 'Calendario': iconName = 'calendar-month'; break
            case 'Fichar':     iconName = 'clock-outline';   break
            case 'Resumen':    iconName = 'chart-bar';       break
            case 'Configurar': iconName = 'cog-outline';     break
          }
          return <MaterialCommunityIcons name={iconName} size={size} color={color} />
        }
      })}
    >
      <Tab.Screen
        name="Calendario"
        component={CalendarScreen}
        options={{ title: 'Calendario' }}
      />
      <Tab.Screen
        name="Fichar"
        component={PunchScreen}
        options={{ title: 'Fichar' }}
      />
      <Tab.Screen
        name="Resumen"
        component={SummaryScreen}
        options={{ title: 'Resumen' ,
          // Quitamos cualquier elemento a la derecha del header
          headerRight: () => null,  
         }}
      />
      <Tab.Screen
        name="Configurar"
        component={SalaryConfigScreen}
        options={{
          title: 'Configurar',
          // Si no quieres header en Configurar, descomenta esta línea:
          // headerShown: false
        }}
      />
    </Tab.Navigator>
  )
}
