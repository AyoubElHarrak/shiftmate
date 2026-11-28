// src/screens/PunchScreen.js
//
// Fichar en tiempo real: «Fichar entrada» abre un turno con la hora actual y
// «Fichar salida» lo cierra y lo guarda. El fichaje en curso se conserva
// aunque se cierre la app. Debajo, horas de hoy/semana y últimos turnos.

import React, { useContext, useMemo, useState, useEffect } from 'react'
import { View, FlatList } from 'react-native'
import { Text, Button, List, Chip, Snackbar, Dialog, Portal, TouchableRipple, useTheme } from 'react-native-paper'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { format, parseISO, startOfDay, startOfWeek, addDays, addWeeks } from 'date-fns'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { AppContext } from '../context/AppContext'
import { shiftHours, shiftLabel, jobForShift, elapsedLabel } from '../utils/shifts'
import { entriesBetween } from '../utils/periods'
import ScreenHeader from '../components/ScreenHeader'
import ClockReminder from '../components/ClockReminder'
import { font, cardStyle, jobColor, makeStyles } from '../theme'
import { useT, hrs, capitalize, dayLong, dayShort } from '../i18n'

const sumHours = list => list.reduce((s, e) => s + shiftHours(e), 0)

// Reloj que se actualiza cada segundo mientras hay un fichaje en curso.
function useNow(active) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    if (!active) return
    setNow(new Date())
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [active])
  return now
}

export default function PunchScreen() {
  const insets     = useSafeAreaInsets()
  const navigation = useNavigation()
  const theme      = useTheme()
  const styles     = useStyles()
  const t          = useT()
  const { entries, jobs, activeShift, clockIn, clockOut, cancelClock } = useContext(AppContext)
  const now = useNow(!!activeShift)

  const [jobId, setJobId]       = useState(null)
  const [snack, setSnack]       = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)

  // Perfil por defecto: el del último turno, o el primero.
  const lastJobId = useMemo(() => {
    const last = [...entries].sort((a, b) => parseISO(b.start) - parseISO(a.start))[0]
    return last && jobForShift(last, jobs)?.id
  }, [entries, jobs])
  const selectedJobId = jobs.some(j => j.id === jobId) ? jobId : (lastJobId || jobs[0]?.id || null)

  const records = useMemo(
    () => [...entries].sort((a, b) => parseISO(b.start) - parseISO(a.start)).slice(0, 30),
    [entries]
  )

  const today     = startOfDay(new Date())
  const weekStart = startOfWeek(today, { weekStartsOn: 1 })
  // El fichaje en curso cuenta como un turno que termina ahora.
  const withActive = activeShift && now > parseISO(activeShift.start)
    ? [...entries, { start: activeShift.start, end: now.toISOString() }]
    : entries
  const hoursToday = sumHours(entriesBetween(withActive, today, addDays(today, 1)))
  const hoursWeek  = sumHours(entriesBetween(withActive, weekStart, addWeeks(weekStart, 1)))

  const onClockOut = () => {
    const r = clockOut(new Date())
    if (r.shift) setSnack(t('Turno guardado: {shift} · {hours}', { shift: shiftLabel(r.shift), hours: hrs(shiftHours(r.shift)) }))
    else if (r.error === 'too-short') setSnack(t('Ha pasado menos de un minuto. Espera o cancela el fichaje.'))
    else if (r.error === 'overlap') {
      setSnack(t('Se solapa con el turno {shift} del {date}. Corrígelo en el Calendario.', { shift: shiftLabel(r.clash), date: format(parseISO(r.clash.start), 'dd/MM') }))
    }
  }

  const activeJob = activeShift && jobForShift(activeShift, jobs)

  const header = (
    <View>
      <ScreenHeader title={t('Fichar')} subtitle={capitalize(dayLong(new Date()))} />
      <ClockReminder onDone={setSnack} />
      <View style={[styles.punchCard, activeShift && styles.punchCardActive]} testID="punch-card">
        {activeShift ? (
          <>
            <View style={styles.liveRow}>
              <View style={styles.liveDot} />
              <Text style={styles.status}>{t('Trabajando')}{activeJob?.name ? ` · ${activeJob.name}` : ''}</Text>
            </View>
            <Text style={styles.since}>
              {t('Desde las {time}', { time: format(parseISO(activeShift.start), 'HH:mm') })}
              {format(parseISO(activeShift.start), 'yyyy-MM-dd') !== format(now, 'yyyy-MM-dd') &&
                t(' del {d}', { d: format(parseISO(activeShift.start), 'dd/MM') })}
            </Text>
            <Text style={styles.timer} testID="punch-timer">{elapsedLabel(activeShift.start, now)}</Text>
            <Button mode="contained" icon="logout" buttonColor="#DC2626" textColor="#FFFFFF" onPress={onClockOut} style={styles.bigBtn}
              contentStyle={styles.bigBtnContent} labelStyle={styles.bigBtnLabel}>
              {t('Fichar salida')}
            </Button>
            <Button mode="text" onPress={() => setConfirmCancel(true)}>{t('Cancelar fichaje')}</Button>
          </>
        ) : (
          <>
            <View style={styles.idleIcon}>
              <MaterialCommunityIcons name="clock-outline" size={34} color={theme.colors.primary} />
            </View>
            <Text style={styles.status}>{t('Sin fichaje en curso')}</Text>
            {jobs.length > 1 && (
              <View style={styles.chips}>
                {jobs.map(j => (
                  <Chip key={j.id} selected={selectedJobId === j.id} showSelectedOverlay
                    icon={({ size }) => <MaterialCommunityIcons name="circle" size={size - 6} color={jobColor(jobs, j.id)} />}
                    accessibilityLabel={t('Fichar como: {name}', { name: j.name || j.id })}
                    onPress={() => setJobId(j.id)} style={styles.chip}>
                    {j.name || `Perfil ${j.id}`}
                  </Chip>
                ))}
              </View>
            )}
            {jobs.length === 1 && <Text style={styles.since}>{jobs[0].name}</Text>}
            <Button mode="contained" icon="login" onPress={() => clockIn(selectedJobId)} style={styles.bigBtn}
              contentStyle={styles.bigBtnContent} labelStyle={styles.bigBtnLabel}>
              {t('Fichar entrada')}
            </Button>
          </>
        )}
      </View>

      <View style={styles.stats} testID="punch-stats">
        <View style={styles.stat}>
          <Text style={styles.statLabel}>{t('Hoy')}</Text>
          <Text style={styles.statValue}>{hrs(hoursToday)}</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>{t('Esta semana')}</Text>
          <Text style={styles.statValue}>{hrs(hoursWeek)}</Text>
        </View>
      </View>

      <Text style={styles.title}>{t('Últimos turnos')}</Text>
    </View>
  )

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <FlatList
        data={records}
        keyExtractor={item => item.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.container}
        renderItem={({ item, index }) => {
          const job = jobForShift(item, jobs)
          return (
            <TouchableRipple
              testID="recent-shift"
              style={[styles.recent, index === 0 && styles.recentFirst, index === records.length - 1 && styles.recentLast]}
              onPress={() => navigation.navigate('Calendario', { date: format(parseISO(item.start), 'yyyy-MM-dd') })}
            >
              <View style={styles.recentRow}>
                <View style={[styles.recentDot, { backgroundColor: jobColor(jobs, job?.id) }]} />
                <View style={styles.recentBody}>
                  <Text style={styles.recentTitle}>{capitalize(dayShort(parseISO(item.start)))} · {shiftLabel(item)}</Text>
                  <Text style={styles.recentMeta}>{job?.name || t('Sin perfil')}</Text>
                </View>
                <Text style={styles.recentHours}>{hrs(shiftHours(item))}</Text>
                <List.Icon icon="chevron-right" color={theme.colors.muted} />
              </View>
            </TouchableRipple>
          )
        }}
        ListEmptyComponent={<Text style={styles.empty}>{t('No hay turnos aún.')}</Text>}
      />

      <Portal>
        <Dialog visible={confirmCancel} onDismiss={() => setConfirmCancel(false)}>
          <Dialog.Title>{t('Cancelar fichaje')}</Dialog.Title>
          <Dialog.Content>
            <Text>{t('Se descartará el fichaje en curso sin guardar ningún turno.')}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmCancel(false)}>{t('Volver')}</Button>
            <Button textColor={theme.colors.error} onPress={() => { cancelClock(); setConfirmCancel(false); setSnack(t('Fichaje cancelado')) }}>
              {t('Descartar')}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={4000}>{snack}</Snackbar>
    </View>
  )
}

const useStyles = makeStyles(t => ({
  screen:          { flex: 1, backgroundColor: t.colors.background },
  container:       { padding: 16, paddingBottom: 32 },
  punchCard:       { ...cardStyle(t), padding: 20, alignItems: 'center', marginBottom: 12 },
  punchCardActive: { borderWidth: 1.5, borderColor: t.colors.primary },
  idleIcon:        { width: 64, height: 64, borderRadius: 32, backgroundColor: t.colors.primaryContainer, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  liveRow:         { flexDirection: 'row', alignItems: 'center' },
  liveDot:         { width: 8, height: 8, borderRadius: 4, backgroundColor: t.colors.success, marginRight: 8, marginBottom: 4 },
  status:          { fontFamily: font.semibold, fontSize: 16, color: t.colors.onSurface, marginBottom: 4 },
  since:           { fontFamily: font.regular, color: t.colors.muted, marginBottom: 8 },
  timer:           { fontFamily: font.bold, fontSize: 48, color: t.colors.onSurface, fontVariant: ['tabular-nums'], marginVertical: 8, letterSpacing: -1 },
  chips:           { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginVertical: 8 },
  chip:            { margin: 4 },
  bigBtn:          { alignSelf: 'stretch', marginTop: 12, borderRadius: 16 },
  bigBtnContent:   { height: 56 },
  bigBtnLabel:     { fontFamily: font.semibold, fontSize: 16 },
  stats:           { flexDirection: 'row', marginHorizontal: -6, marginBottom: 20 },
  stat:            { ...cardStyle(t), flex: 1, padding: 14, marginHorizontal: 6 },
  statLabel:       { fontFamily: font.regular, color: t.colors.muted, fontSize: 12 },
  statValue:       { fontFamily: font.bold, fontSize: 22, color: t.colors.onSurface, fontVariant: ['tabular-nums'], marginTop: 2 },
  title:           { fontFamily: font.semibold, fontSize: 13, color: t.colors.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },
  recent:          { backgroundColor: t.colors.surface, borderBottomWidth: 1, borderBottomColor: t.colors.outlineVariant },
  recentFirst:     { borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  recentLast:      { borderBottomLeftRadius: 16, borderBottomRightRadius: 16, borderBottomWidth: 0 },
  recentRow:       { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingLeft: 14, paddingRight: 6 },
  recentDot:       { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  recentBody:      { flex: 1 },
  recentTitle:     { fontFamily: font.medium, fontSize: 15, color: t.colors.onSurface },
  recentMeta:      { fontFamily: font.regular, fontSize: 13, color: t.colors.muted, marginTop: 2 },
  recentHours:     { fontFamily: font.semibold, fontSize: 14, color: t.colors.onSurface, fontVariant: ['tabular-nums'] },
  empty:           { fontFamily: font.regular, textAlign: 'center', marginTop: 20, color: t.colors.muted }
}))
