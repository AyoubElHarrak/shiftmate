// src/screens/CalendarScreen.js

import React, { useState, useEffect, useContext } from 'react'
import { View, StyleSheet, Alert } from 'react-native'
import { Text, Button, Divider } from 'react-native-paper'
import { useRoute } from '@react-navigation/native'
import { Calendar, LocaleConfig } from 'react-native-calendars'
import DateTimePicker from '@react-native-community/datetimepicker'
import { format, parseISO, isSameDay } from 'date-fns'
import { AppContext } from '../context/AppContext'

// Configuración locale español
LocaleConfig.locales['es'] = {
  monthNames: ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],
  monthNamesShort: ['ene.','feb.','mar.','abr.','may.','jun.','jul.','ago.','sep.','oct.','nov.','dic.'],
  dayNames: ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'],
  dayNamesShort: ['dom.','lun.','mar.','mié.','jue.','vie.','sáb.'],
  today: 'Hoy'
}
LocaleConfig.defaultLocale = 'es'

export default function CalendarScreen() {
  const { entries: records, addEntry, updateEntry, deleteEntry } = useContext(AppContext)
  const route = useRoute()
  const [selectedDay, setSelectedDay] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [entryTime, setEntryTime]     = useState(null)
  const [exitTime, setExitTime]       = useState(null)
  const [tempTime, setTempTime]       = useState(null)
  const [timeTarget, setTimeTarget]   = useState(null)

  // Si dateString es undefined, tomamos el día actual.
  const buildDate = (
    dateString = format(new Date(), 'yyyy-MM-dd'),
    hours,
    minutes
  ) => {
    const [y, m, d] = dateString.split('-').map(n => parseInt(n, 10))
    return new Date(y, m - 1, d, hours, minutes, 0, 0)
  }

  // Si se llega desde «Fichar» con un día concreto, lo seleccionamos.
  useEffect(() => {
    if (route.params?.date) setSelectedDay(route.params.date)
  }, [route.params?.date])

  // parseISO interpreta 'yyyy-MM-dd' en hora local (new Date() lo haría en UTC).
  const selectedDate = parseISO(selectedDay)
  const isOnSelectedDay = r => isSameDay(parseISO(r.start), selectedDate)

  useEffect(() => {
    const rec = records.find(isOnSelectedDay)
    if (rec) {
      setEntryTime(parseISO(rec.start))
      setExitTime(parseISO(rec.end))
    } else {
      setEntryTime(null)
      setExitTime(null)
    }
  }, [selectedDay, records])

  const onSelectEntry = () => {
    const now = new Date()
    const defaultDT = buildDate(selectedDay, now.getHours(), now.getMinutes())
    setTimeTarget('entry')
    setTempTime(entryTime || defaultDT)
  }

  const onSelectExit = () => {
    const now = new Date()
    const defaultDT = buildDate(selectedDay, now.getHours(), now.getMinutes())
    setTimeTarget('exit')
    setTempTime(exitTime || defaultDT)
  }

  const saveRecord = () => {
    if (tempTime && timeTarget) {
      if (timeTarget === 'entry') setEntryTime(tempTime)
      else setExitTime(tempTime)
      setTempTime(null)
      setTimeTarget(null)
      return
    }
    if (!entryTime || !exitTime) return

    let exit = exitTime
    if (exit <= entryTime) exit = new Date(exit.getTime() + 24 * 3600 * 1000)
    const newRec = { start: entryTime.toISOString(), end: exit.toISOString() }

    const existing = records.find(isOnSelectedDay)
    if (existing) updateEntry({ ...existing, ...newRec })
    else addEntry(newRec)
    Alert.alert('Guardado', 'Registro actualizado correctamente.')
  }

  const deleteRecord = () => {
    Alert.alert(
      'Eliminar registros',
      '¿Quieres eliminar el fichaje de este día?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            records.filter(isOnSelectedDay).forEach(r => deleteEntry(r.id))
            setEntryTime(null)
            setExitTime(null)
            Alert.alert('Eliminado', 'Registro borrado correctamente.')
          }
        }
      ]
    )
  }

  const marked = {}
  records.forEach(r => {
    try {
      const d = format(parseISO(r.start), 'yyyy-MM-dd')
      marked[d] = { marked: true, dotColor: '#3B82F6' }
    } catch {}
  })
  marked[selectedDay] = {
    ...(marked[selectedDay] || {}),
    selected: true,
    selectedColor: '#3B82F6'
  }

  return (
    <View style={styles.container}>
      <Calendar
        firstDay={1}
        markedDates={marked}
        onDayPress={day => setSelectedDay(day.dateString)}
      />
      <Divider style={{ marginVertical: 16 }} />

      <Text style={styles.label}>
        Fecha: {format(selectedDate, 'dd/MM/yyyy')}
      </Text>

      <Button mode="outlined" onPress={onSelectEntry} style={styles.btn}>
        {entryTime
          ? `Entrada: ${format(entryTime, 'HH:mm')}`
          : 'Seleccionar entrada'}
      </Button>
      <Button
        mode="outlined"
        onPress={onSelectExit}
        style={[styles.btn, { marginBottom: 20 }]}
      >
        {exitTime
          ? `Salida: ${format(exitTime, 'HH:mm')}`
          : 'Seleccionar salida'}
      </Button>

      {timeTarget && (
        <DateTimePicker
          value={tempTime}
          mode="time"
          display="spinner"
          locale="es-ES"
          onChange={(e, dt) => {
            if (e.type === 'set' && dt) setTempTime(dt)
            else {
              setTempTime(null)
              setTimeTarget(null)
            }
          }}
        />
      )}

      <Button mode="contained" onPress={saveRecord} style={styles.saveBtn}>
        {timeTarget
          ? 'Aceptar hora'
          : !entryTime || !exitTime
          ? 'Selecciona ambas horas'
          : 'Guardar registro'}
      </Button>

      {records.some(isOnSelectedDay) && (
        <Button
          mode="text"
          icon="delete"
          onPress={deleteRecord}
          style={styles.deleteBtn}
        >
          Eliminar registros
        </Button>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#F3F4F6' },
  label:     { textAlign: 'center', marginBottom: 12, fontWeight: '600' },
  btn:       { marginBottom: 12 },
  saveBtn:   { marginTop: 8 },
  deleteBtn: { marginTop: 4, alignSelf: 'center' }
})
