// src/components/StatsCard.js
//
// Resumen → Año → «Estadísticas»: el mejor mes, el €/hora real, la media
// semanal y la comparación con el año anterior. Ver src/utils/stats.js.

import React from 'react'
import { View } from 'react-native'
import { Text, useTheme } from 'react-native-paper'
import { useT, money, hrs, dec, fmt, capitalize } from '../i18n'
import { font, cardStyle, makeStyles } from '../theme'

const monthName = i => capitalize(fmt(new Date(2000, i, 1), 'LLLL'))
const weekdayName = i => fmt(new Date(2024, 0, 1 + i), 'EEEE') // 1/1/2024 fue lunes

function Tile({ value, label, testID }) {
  const styles = useStyles()
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}: ${value}`} testID={testID}>
      <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  )
}

export default function StatsCard({ stats, year }) {
  const styles = useStyles()
  const theme = useTheme()
  const t = useT()
  if (!stats) return null
  const pct = n => (n === null || n === undefined ? '—' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${dec(Math.abs(n), 1)} %`)
  const color = n => (n > 0 ? theme.colors.success : n < 0 ? theme.colors.error : theme.colors.muted)

  return (
    <View style={styles.card} testID="year-stats">
      <Text style={styles.title} accessibilityRole="header">{t('Estadísticas · {year}', { year })}</Text>
      <View style={styles.tiles}>
        <Tile value={`${money(stats.netPerHour)}/h`} label={t('Neto real por hora')} testID="stat-net-hour" />
        <Tile value={`${money(stats.grossPerHour)}/h`} label={t('Bruto por hora')} />
        <Tile value={hrs(stats.avgWeekly)} label={t('Media a la semana')} />
        <Tile value={`${Math.round(stats.nightShare * 100)} %`} label={t('Horas de noche')} />
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>{t('Mejor mes')}</Text>
        <Text style={styles.value}>{monthName(stats.best.index)} · {money(stats.best.net)}</Text>
      </View>
      {stats.worst && stats.worst.index !== stats.best.index && (
        <View style={styles.row}>
          <Text style={styles.label}>{t('Mes más flojo')}</Text>
          <Text style={styles.value}>{monthName(stats.worst.index)} · {money(stats.worst.net)}</Text>
        </View>
      )}
      <View style={styles.row}>
        <Text style={styles.label}>{t('El día que más trabajas')}</Text>
        <Text style={styles.value}>{capitalize(weekdayName(stats.topWeekday))}</Text>
      </View>

      {stats.vsPrev ? (
        <>
          <Text style={styles.sub}>{t('Frente a {year}', { year: year - 1 })}</Text>
          {stats.ytd && (
            <>
              <View style={styles.row}>
                <Text style={styles.label}>{t('Horas en lo que va de año')}</Text>
                <Text style={[styles.value, { color: color(stats.ytd.hoursChange) }]}>{pct(stats.ytd.hoursChange)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>{t('Neto en lo que va de año')}</Text>
                <Text style={[styles.value, { color: color(stats.ytd.netChange) }]} testID="stat-ytd-net">{pct(stats.ytd.netChange)}</Text>
              </View>
              <Text style={styles.hint}>{t('{now} este año frente a {before} en los mismos meses de {year}.', { now: money(stats.ytd.net), before: money(stats.ytd.prevNet), year: year - 1 })}</Text>
            </>
          )}
          {!stats.ytd && (
            <>
              <View style={styles.row}>
                <Text style={styles.label}>{t('Horas')}</Text>
                <Text style={[styles.value, { color: color(stats.vsPrev.hours) }]}>{pct(stats.vsPrev.hours)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>{t('Neto')}</Text>
                <Text style={[styles.value, { color: color(stats.vsPrev.net) }]}>{pct(stats.vsPrev.net)}</Text>
              </View>
            </>
          )}
          <View style={styles.row}>
            <Text style={styles.label}>{t('Neto por hora')}</Text>
            <Text style={[styles.value, { color: color(stats.vsPrev.netPerHour) }]}>{pct(stats.vsPrev.netPerHour)}</Text>
          </View>
        </>
      ) : (
        <Text style={styles.hint}>{t('Cuando tengas turnos de {year} podrás comparar los dos años.', { year: year - 1 })}</Text>
      )}
    </View>
  )
}

const useStyles = makeStyles(th => ({
  card:      { ...cardStyle(th), padding: 16, marginBottom: 12 },
  title:     { fontFamily: font.semibold, fontSize: 15, color: th.colors.onSurface, marginBottom: 10 },
  tiles:     { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, marginBottom: 6 },
  tile:      { width: '50%', padding: 4 },
  tileValue: { fontFamily: font.bold, fontSize: 18, color: th.colors.primary, fontVariant: ['tabular-nums'] },
  tileLabel: { fontFamily: font.regular, fontSize: 12, color: th.colors.muted },
  row:       { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  label:     { fontFamily: font.regular, color: th.colors.onSurfaceVariant, flexShrink: 1, marginRight: 8 },
  value:     { fontFamily: font.semibold, color: th.colors.onSurface, fontVariant: ['tabular-nums'] },
  sub:       { fontFamily: font.semibold, fontSize: 13, color: th.colors.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 10, marginBottom: 2 },
  hint:      { fontFamily: font.regular, marginTop: 6, color: th.colors.muted, fontSize: 13 }
}))
