// src/screens/PunchScreen.js
//
// Fichar en tiempo real: «Fichar entrada» abre un turno con la hora actual y
// «Fichar salida» lo cierra y lo guarda. El fichaje en curso se conserva
// aunque se cierre la app. Debajo, horas de hoy/semana y últimos turnos.

import React, { useContext, useMemo, useState, useEffect } from 'react'
import { View, StyleSheet, FlatList } from 'react-native'
import { Text, Button, List, Divider, Chip, Snackbar, Dialog, Portal } from 'react-native-paper'
import { format, parseISO, startOfDay, startOfWeek, addDays, addWeeks } from 'date-fns'
import { es } from 'date-fns/locale'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { AppContext } from '../context/AppContext'
import { shiftHours, shiftLabel, jobForShift, elapsedLabel } from '../utils/shifts'
import { entriesBetween } from '../utils/periods'

const capitalize = t => t.charAt(0).toUpperCase() + t.slice(1)
const hrs = n => `${n.toFixed(2).replace('.', ',')} h`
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
    if (r.shift) setSnack(`Turno guardado: ${shiftLabel(r.shift)} · ${hrs(shiftHours(r.shift))}`)
    else if (r.error === 'too-short') setSnack('Ha pasado menos de un minuto. Espera o cancela el fichaje.')
    else if (r.error === 'overlap') {
      setSnack(`Se solapa con el turno ${shiftLabel(r.clash)} del ${format(parseISO(r.clash.start), 'dd/MM')}. Corrígelo en el Calendario.`)
    }
  }

  const activeJob = activeShift && jobForShift(activeShift, jobs)

  const header = (
    <View>
      <View style={styles.punchCard} testID="punch-card">
        {activeShift ? (
          <>
            <Text style={styles.status}>Trabajando{activeJob?.name ? ` · ${activeJob.name}` : ''}</Text>
            <Text style={styles.since}>
              Desde las {format(parseISO(activeShift.start), 'HH:mm')}
              {format(parseISO(activeShift.start), 'yyyy-MM-dd') !== format(now, 'yyyy-MM-dd') &&
                ` del ${format(parseISO(activeShift.start), 'dd/MM')}`}
            </Text>
            <Text style={styles.timer} testID="punch-timer">{elapsedLabel(activeShift.start, now)}</Text>
            <Button mode="contained" icon="logout" buttonColor="#DC2626" onPress={onClockOut} style={styles.bigBtn}
              contentStyle={styles.bigBtnContent}>
              Fichar salida
            </Button>
            <Button mode="text" onPress={() => setConfirmCancel(true)}>Cancelar fichaje</Button>
          </>
        ) : (
          <>
            <Text style={styles.status}>{capitalize(format(new Date(), "EEEE d 'de' MMMM", { locale: es }))}</Text>
            {jobs.length > 1 && (
              <View style={styles.chips}>
                {jobs.map(j => (
                  <Chip key={j.id} selected={selectedJobId === j.id} showSelectedOverlay
                    accessibilityLabel={`Fichar como: ${j.name || `Perfil ${j.id}`}`}
                    onPress={() => setJobId(j.id)} style={styles.chip}>
                    {j.name || `Perfil ${j.id}`}
                  </Chip>
                ))}
              </View>
            )}
            {jobs.length === 1 && <Text style={styles.since}>{jobs[0].name}</Text>}
            <Button mode="contained" icon="login" onPress={() => clockIn(selectedJobId)} style={styles.bigBtn}
              contentStyle={styles.bigBtnContent}>
              Fichar entrada
            </Button>
          </>
        )}
      </View>

      <View style={styles.stats} testID="punch-stats">
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Hoy</Text>
          <Text style={styles.statValue}>{hrs(hoursToday)}</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Esta semana</Text>
          <Text style={styles.statValue}>{hrs(hoursWeek)}</Text>
        </View>
      </View>

      <Text style={styles.title}>Últimos turnos</Text>
      <Divider />
    </View>
  )

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <FlatList
        data={records}
        keyExtractor={item => item.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.container}
        ItemSeparatorComponent={Divider}
        renderItem={({ item }) => (
          <List.Item
            testID="recent-shift"
            title={`${format(parseISO(item.start), "EEE d MMM", { locale: es })} · ${shiftLabel(item)}`}
            description={`${jobForShift(item, jobs)?.name || 'Sin perfil'} · ${hrs(shiftHours(item))}`}
            left={props => <List.Icon {...props} icon="clock-outline" />}
            right={props => <List.Icon {...props} icon="chevron-right" />}
            onPress={() => navigation.navigate('Calendario', { date: format(parseISO(item.start), 'yyyy-MM-dd') })}
          />
        )}
        ListEmptyComponent={<Text style={styles.empty}>No hay turnos aún.</Text>}
      />

      <Portal>
        <Dialog visible={confirmCancel} onDismiss={() => setConfirmCancel(false)}>
          <Dialog.Title>Cancelar fichaje</Dialog.Title>
          <Dialog.Content>
            <Text>Se descartará el fichaje en curso sin guardar ningún turno.</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmCancel(false)}>Volver</Button>
            <Button textColor="#DC2626" onPress={() => { cancelClock(); setConfirmCancel(false); setSnack('Fichaje cancelado') }}>
              Descartar
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={4000}>{snack}</Snackbar>
    </View>
  )
}

const styles = StyleSheet.create({
  screen:        { flex: 1, backgroundColor: '#F3F4F6' },
  container:     { padding: 16, paddingBottom: 32 },
  punchCard:     { backgroundColor: '#fff', borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 12 },
  status:        { fontSize: 16, fontWeight: '600', marginBottom: 4 },
  since:         { color: '#6B7280', marginBottom: 8 },
  timer:         { fontSize: 40, fontWeight: '700', fontVariant: ['tabular-nums'], marginVertical: 8 },
  chips:         { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginVertical: 8 },
  chip:          { margin: 4 },
  bigBtn:        { alignSelf: 'stretch', marginTop: 8, borderRadius: 28 },
  bigBtnContent: { height: 56 },
  stats:         { flexDirection: 'row', marginBottom: 16 },
  stat:          { flex: 1, backgroundColor: '#fff', borderRadius: 8, padding: 12, marginHorizontal: 4, alignItems: 'center' },
  statLabel:     { color: '#6B7280', fontSize: 12 },
  statValue:     { fontSize: 18, fontWeight: '600' },
  title:         { fontSize: 16, fontWeight: '600', marginBottom: 8 },
  empty:         { textAlign: 'center', marginTop: 20, color: '#6B7280' }
})
