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

// Alto contraste (Configurar → Accesibilidad): textos secundarios y bordes
// más oscuros (o más claros en modo oscuro) y fondos lisos.
const highContrast = {
  light: {
    primary: '#3730A3', background: '#FFFFFF', surfaceVariant: '#E5E7EB',
    onSurface: '#000000', onSurfaceVariant: '#1F2937', onBackground: '#000000',
    outline: '#4B5563', outlineVariant: '#6B7280', muted: '#374151',
    error: '#B91C1C', success: '#15803D', holiday: '#BE123C', track: '#D1D5DB'
  },
  dark: {
    primary: '#C7D2FE', onPrimary: '#000000', background: '#000000', surface: '#0B0D12', surfaceVariant: '#1F2430',
    onSurface: '#FFFFFF', onSurfaceVariant: '#E5E7EB', onBackground: '#FFFFFF',
    outline: '#9CA3AF', outlineVariant: '#6B7280', muted: '#D1D5DB',
    error: '#FCA5A5', success: '#86EFAC', holiday: '#FDA4AF', track: '#374151'
  }
}

export const TEXT_SCALES = [1, 1.15, 1.3]

// Colores de los perfiles de trabajo, en orden de creación
export const JOB_COLORS = ['#4F46E5', '#F97316', '#14B8A6', '#EC4899', '#EAB308', '#0EA5E9', '#8B5CF6', '#84CC16']

export function jobColor(jobs = [], jobId) {
  const i = jobs.findIndex(j => j.id === jobId)
  return JOB_COLORS[(i < 0 ? 0 : i) % JOB_COLORS.length]
}

// Las fuentes de Paper con Inter (una familia por peso: iOS no sintetiza
// negritas en fuentes cargadas a mano).
function interFonts(base, scale = 1) {
  const fonts = {}
  for (const [k, v] of Object.entries(base)) {
    if (typeof v !== 'object') { fonts[k] = v; continue }
    const w = String(v.fontWeight || '400')
    const fontFamily = w === '400' ? font.regular : w === '500' ? font.medium : font.semibold
    fonts[k] = { ...v, fontFamily, fontWeight: '400' }
    if (scale !== 1 && v.fontSize) fonts[k].fontSize = Math.round(v.fontSize * scale)
    if (scale !== 1 && v.lineHeight) fonts[k].lineHeight = Math.round(v.lineHeight * scale)
  }
  return fonts
}

export function buildTheme(dark, { textScale = 1, contrast = false } = {}) {
  const base = dark ? MD3DarkTheme : MD3LightTheme
  const mode = dark ? 'dark' : 'light'
  const c = contrast ? { ...palette[mode], ...highContrast[mode] } : palette[mode]
  return {
    ...base,
    dark,
    textScale,
    contrast,
    roundness: 4,
    fonts: interFonts(base.fonts, textScale),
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
  if (theme.contrast) return { backgroundColor: theme.colors.surface, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.outline }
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

/** Aplica el tamaño de texto elegido a los fontSize y lineHeight de unos estilos. */
export function scaleStyles(styles, scale = 1) {
  if (!scale || scale === 1) return styles
  const out = {}
  for (const [k, v] of Object.entries(styles)) {
    if (!v || typeof v !== 'object') { out[k] = v; continue }
    out[k] = { ...v }
    if (typeof v.fontSize === 'number') out[k].fontSize = Math.round(v.fontSize * scale)
    if (typeof v.lineHeight === 'number') out[k].lineHeight = Math.round(v.lineHeight * scale)
  }
  return out
}

// makeStyles(theme => ({...})) → hook que devuelve estilos según el tema
// (colores, alto contraste y tamaño de texto)
export function makeStyles(factory) {
  return function useStyles() {
    const theme = useTheme()
    return useMemo(() => StyleSheet.create(scaleStyles(factory(theme), theme.textScale)), [theme])
  }
}
