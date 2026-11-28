// src/theme.js
//
// Sistema de diseño «Limpio y profesional»: un único acento azul índigo,
// tipografía Inter, tarjetas redondeadas y modo claro/oscuro automático
// según el ajuste del teléfono. Cada perfil de trabajo tiene su color.

import { useMemo } from 'react'
import { StyleSheet } from 'react-native'
import { MD3LightTheme, MD3DarkTheme, useTheme } from 'react-native-paper'
import { DefaultTheme as NavLight, DarkTheme as NavDark } from '@react-navigation/native'

// Familias de Inter cargadas en App.js con useFonts
export const font = {
  regular:  'Inter_400Regular',
  medium:   'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold:     'Inter_700Bold'
}

const palette = {
  light: {
    primary:          '#4F46E5',
    onPrimary:        '#FFFFFF',
    primaryContainer: '#E0E7FF',
    onPrimaryContainer: '#312E81',
    secondaryContainer: '#E0E7FF',
    onSecondaryContainer: '#312E81',
    background:       '#F4F5F9',
    surface:          '#FFFFFF',
    surfaceVariant:   '#EEF0F6',
    onSurface:        '#111827',
    onSurfaceVariant: '#4B5563',
    onBackground:     '#111827',
    outline:          '#D1D5DB',
    outlineVariant:   '#E5E7EB',
    muted:            '#6B7280',
    error:            '#DC2626',
    success:          '#16A34A',
    holiday:          '#E11D48',
    track:            '#E5E7EB',
    shadow:           '#0F172A'
  },
  dark: {
    primary:          '#818CF8',
    onPrimary:        '#1E1B4B',
    primaryContainer: '#312E81',
    onPrimaryContainer: '#E0E7FF',
    secondaryContainer: '#312E81',
    onSecondaryContainer: '#E0E7FF',
    background:       '#0B0E14',
    surface:          '#161A23',
    surfaceVariant:   '#1F2430',
    onSurface:        '#F3F4F6',
    onSurfaceVariant: '#C2C7D0',
    onBackground:     '#F3F4F6',
    outline:          '#3A4150',
    outlineVariant:   '#262C38',
    muted:            '#9CA3AF',
    error:            '#F87171',
    success:          '#4ADE80',
    holiday:          '#FB7185',
    track:            '#2A3140',
    shadow:           '#000000'
  }
}

// Colores de los perfiles de trabajo, en orden de creación
export const JOB_COLORS = ['#4F46E5', '#F97316', '#14B8A6', '#EC4899', '#EAB308', '#0EA5E9', '#8B5CF6', '#84CC16']

export function jobColor(jobs = [], jobId) {
  const i = jobs.findIndex(j => j.id === jobId)
  return JOB_COLORS[(i < 0 ? 0 : i) % JOB_COLORS.length]
}

// Las fuentes de Paper con Inter (una familia por peso: iOS no sintetiza
// negritas en fuentes cargadas a mano).
function interFonts(base) {
  const fonts = {}
  for (const [k, v] of Object.entries(base)) {
    if (typeof v !== 'object') { fonts[k] = v; continue }
    const w = String(v.fontWeight || '400')
    const fontFamily = w === '400' ? font.regular : w === '500' ? font.medium : font.semibold
    fonts[k] = { ...v, fontFamily, fontWeight: '400' }
  }
  return fonts
}

function buildTheme(dark) {
  const base = dark ? MD3DarkTheme : MD3LightTheme
  const c = palette[dark ? 'dark' : 'light']
  return {
    ...base,
    dark,
    roundness: 4,
    fonts: interFonts(base.fonts),
    colors: {
      ...base.colors,
      ...c,
      elevation: {
        ...base.colors.elevation,
        level1: c.surface,
        level2: c.surface,
        level3: c.surface
      }
    }
  }
}

export const lightTheme = buildTheme(false)
export const darkTheme  = buildTheme(true)

export function navigationTheme(theme) {
  const base = theme.dark ? NavDark : NavLight
  return {
    ...base,
    colors: {
      ...base.colors,
      primary:    theme.colors.primary,
      background: theme.colors.background,
      card:       theme.colors.surface,
      text:       theme.colors.onSurface,
      border:     theme.colors.outlineVariant
    }
  }
}

// Sombra suave de las tarjetas (en oscuro, un borde fino en su lugar)
export function cardStyle(theme) {
  return theme.dark
    ? { backgroundColor: theme.colors.surface, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.outlineVariant }
    : {
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        shadowColor: theme.colors.shadow,
        shadowOpacity: 0.06,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2
      }
}

// makeStyles(theme => ({...})) → hook que devuelve estilos según el tema
export function makeStyles(factory) {
  return function useStyles() {
    const theme = useTheme()
    return useMemo(() => StyleSheet.create(factory(theme)), [theme])
  }
}
