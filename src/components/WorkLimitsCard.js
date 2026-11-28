// src/components/WorkLimitsCard.js
//
// Resumen → «Control de jornada»: avisos del mes según el Estatuto de los
// Trabajadores (ver src/utils/workLimits.js). También exporta el texto de
// cada aviso, que usa el Calendario al guardar un turno.

import React, { useContext, useMemo } from 'react'
import { View } from 'react-native'
import { Text, useTheme } from 'react-native-paper'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { parseISO } from 'date-fns'
import { AppContext } from '../context/AppContext'
import { dayWarnings, yearLimits, workLimits } from '../utils/workLimits'
import { t as tr, useT, hrs, fmt } from '../i18n'
import { font, cardStyle, makeStyles } from '../theme'

const day = d => fmt(parseISO(d), 'd MMM')

/** Texto de un aviso de jornada. */
export function warningText(w, settings = {}) {
  const lim = workLimits(settings)
  const base = w.type === 'daily'
    ? tr('{date}: {h} de trabajo (máximo {max} al día)', { date: day(w.day), h: hrs(w.value), max: hrs(lim.maxDaily) })
    : w.type === 'rest'
      ? tr('{date}: solo {h} de descanso desde la jornada anterior (mínimo {min})', { date: day(w.day), h: hrs(w.value), min: hrs(lim.minRest) })
      : tr('{from} – {to}: {n} días seguidos (descanso semanal: día y medio)', { from: day(w.from), to: day(w.day), n: w.value })
  return w.planned ? `${base} · ${tr('planificado')}` : base
}

export default function WorkLimitsCard({ entries = [], planned = [], monthStart, monthEnd }) {
  const styles = useStyles()
  const theme = useTheme()
  const t = useT()
  const { settings = {} } = useContext(AppContext)
  const lim = workLimits(settings)
  const warnings = useMemo(
    () => dayWarnings({ entries, planned, from: monthStart, to: monthEnd, settings }),
    [entries, planned, monthStart, monthEnd, settings]
  )
  const year = useMemo(() => yearLimits(entries, monthStart.getFullYear(), settings), [entries, monthStart, settings])
  if (!lim.enabled) return null
  const items = [
    ...warnings.map(w => ({ key: `${w.type}-${w.day}`, icon: w.type === 'rest' ? 'bed-clock' : w.type === 'daily' ? 'clock-alert-outline' : 'calendar-alert', text: warningText(w, settings) })),
    ...(year?.avgOver ? [{ key: 'avg', icon: 'chart-line', text: t('Media de {h} a la semana en {year} (máximo 40 h de media)', { h: hrs(year.avgWeekly), year: monthStart.getFullYear() }) }] : []),
    ...(year?.overtimeOver ? [{ key: 'ot', icon: 'timer-alert-outline', text: t('{h} por encima de 40 h semanales en {year} (máximo 80 horas extra al año)', { h: hrs(year.overtime), year: monthStart.getFullYear() }) }] : [])
  ]

  return (
    <View style={styles.card} testID="work-limits">
      <Text style={styles.title} accessibilityRole="header">{t('Control de jornada')}</Text>
      {items.length === 0 ? (
        <View style={styles.item}>
          <MaterialCommunityIcons name="check-circle-outline" size={18} color={theme.colors.success} />
          <Text style={styles.text}>{t('Este mes cumples los límites de jornada y descanso.')}</Text>
        </View>
      ) : items.map(i => (
        <View key={i.key} style={styles.item}>
          <MaterialCommunityIcons name={i.icon} size={18} color={theme.colors.error} />
          <Text style={styles.text}>{i.text}</Text>
        </View>
      ))}
      <Text style={styles.hint}>{t('Según el Estatuto de los Trabajadores. Tu convenio puede repartir la jornada de otra forma; cambia los límites en Configurar.')}</Text>
    </View>
  )
}

const useStyles = makeStyles(th => ({
  card:  { ...cardStyle(th), padding: 16, marginBottom: 12 },
  title: { fontFamily: font.semibold, fontSize: 15, color: th.colors.onSurface, marginBottom: 6 },
  item:  { flexDirection: 'row', alignItems: 'flex-start', marginVertical: 3 },
  text:  { fontFamily: font.regular, color: th.colors.onSurface, marginLeft: 8, flex: 1 },
  hint:  { fontFamily: font.regular, marginTop: 8, color: th.colors.muted, fontSize: 13 }
}))
