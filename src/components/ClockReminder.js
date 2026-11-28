// src/components/ClockReminder.js
//
// Aviso dentro de la app para fichar la entrada o la salida de un turno
// planificado. No usa notificaciones: solo se ve con la app abierta.

import React, { useContext, useEffect, useState } from 'react'
import { View } from 'react-native'
import { Text, Button, IconButton, useTheme } from 'react-native-paper'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { useNavigation } from '@react-navigation/native'
import { AppContext } from '../context/AppContext'
import { clockReminder } from '../utils/reminders'
import { shiftLabel, jobForShift } from '../utils/shifts'
import { font, makeStyles } from '../theme'
import { t, useT } from '../i18n'

function useMinuteClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(id)
  }, [])
  return now
}

const inText = m => (m > 1 ? t('Tu turno empieza en {m} min', { m }) : m >= 0 ? t('Tu turno empieza ya') : t('Tu turno empezó hace {m} min', { m: -m }))

export default function ClockReminder({ onDone }) {
  const theme = useTheme()
  const styles = useStyles()
  useT()
  const navigation = useNavigation()
  const { planned = [], activeShift, settings, jobs, clockIn, clockOut, dismissedReminders = [], dismissReminder } = useContext(AppContext)
  const now = useMinuteClock()
  const r = clockReminder({ planned, activeShift, now, settings, dismissed: dismissedReminders })
  if (!r) return null

  const job = jobForShift(r.shift, jobs)
  const isIn = r.type === 'clock-in'
  const act = () => {
    if (isIn) {
      clockIn(job?.id ?? r.shift.jobId ?? null)
      onDone?.(t('Entrada fichada'))
    } else {
      const res = clockOut(new Date())
      onDone?.(res.shift ? t('Salida fichada') : t('No se pudo fichar la salida: revísalo en Fichar'))
    }
    navigation.navigate('Fichar')
  }

  return (
    <View style={styles.banner} testID="clock-reminder" accessibilityRole="alert">
      <MaterialCommunityIcons name={isIn ? 'bell-ring-outline' : 'bell-alert-outline'} size={22} color={theme.colors.onPrimaryContainer} />
      <View style={styles.body}>
        <Text style={styles.title}>
          {isIn ? inText(r.minutes) : t('Tu turno terminaba hace {m} min', { m: r.minutes })}
        </Text>
        <Text style={styles.meta}>
          {shiftLabel(r.shift)}{job?.name && jobs.length > 1 ? ` · ${job.name}` : ''}
        </Text>
      </View>
      <Button compact mode="contained" onPress={act} style={styles.btn}>
        {isIn ? t('Fichar entrada') : t('Fichar salida')}
      </Button>
      <IconButton icon="close" size={18} iconColor={theme.colors.onPrimaryContainer} accessibilityLabel={t('Descartar aviso')}
        onPress={() => dismissReminder(r.shift.id)} style={styles.close} />
    </View>
  )
}

const useStyles = makeStyles(t => ({
  banner: { flexDirection: 'row', alignItems: 'center', backgroundColor: t.colors.primaryContainer, borderRadius: 16, paddingLeft: 14, paddingVertical: 10, marginBottom: 12 },
  body:   { flex: 1, marginLeft: 10 },
  title:  { fontFamily: font.semibold, fontSize: 14, color: t.colors.onPrimaryContainer },
  meta:   { fontFamily: font.regular, fontSize: 13, color: t.colors.onPrimaryContainer, opacity: 0.8, marginTop: 1 },
  btn:    { borderRadius: 12, marginLeft: 6 },
  close:  { margin: 0 }
}))
