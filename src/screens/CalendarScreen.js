// src/screens/CalendarScreen.js

import React, {
  useState,
  useEffect,
  useContext,
  useLayoutEffect
} from 'react'
import {
  ScrollView,
  StyleSheet,
  Alert
} from 'react-native'
import {
  Text,
  Button,
  Divider,
  Menu,
  TouchableRipple
} from 'react-native-paper'
import { Calendar, LocaleConfig } from 'react-native-calendars'
import DateTimePicker from '@react-native-community/datetimepicker'
import { format, parseISO, isSameDay } from 'date-fns'
import { v4 as uuidv4 } from 'uuid'
import { AppContext } from '../context/AppContext'

// Configuración locale español
LocaleConfig.locales['es'] = {
  monthNames:      ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],
  monthNamesShort: ['ene.','feb.','mar.','abr.','may.','jun.','jul.','ago.','sep.','oct.','nov.','dic.'],
  dayNames:        ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'],
  dayNamesShort:   ['dom.','lun.','mar.','mié.','jue.','vie.','sáb.'],
  today:           'Hoy'
}
LocaleConfig.defaultLocale = 'es'

export default function CalendarScreen({ navigation }) {
  const {
    jobs,
    selectedJobId,
    setSelectedJobId,
    filteredEntries,
    addEntry,
    updateEntry,
    deleteEntry
  } = useContext(AppContext)

  const currentJob = jobs.find(j => j.id === selectedJobId)

  const [selectedDay, setSelectedDay]   = useState(format(new Date(), 'yyyy-MM-dd'))
  const [entryTime, setEntryTime]       = useState(null)
  const [exitTime, setExitTime]         = useState(null)
  const [tempTime, setTempTime]         = useState(null)
  const [timeTarget, setTimeTarget]     = useState(null) // 'entry' | 'exit'
  const [menuVisible, setMenuVisible]   = useState(false)

  const openMenu  = () => setMenuVisible(true)
  const closeMenu = () => setMenuVisible(false)

  useLayoutEffect(() => {
    navigation.setOptions({
      headerLeft: () => (
        <Menu
          visible={menuVisible}
          onDismiss={closeMenu}
          anchor={
            <TouchableRipple onPress={openMenu} style={styles.anchor}>
              <Text style={styles.anchorText}>
                {currentJob?.name || 'Seleccionar perfil'}
              </Text>
            </TouchableRipple>
          }
        >
          {jobs.map(job => (
            <Menu.Item
              key={job.id}
              title={job.name}
              onPress={() => {
                setSelectedJobId(job.id)
                closeMenu()
              }}
            />
          ))}
        </Menu>
      ),
      headerTitle: 'Calendario'
    })
  }, [navigation, menuVisible, jobs, selectedJobId])

  useEffect(() => {
    const rec = filteredEntries.find(r =>
      isSameDay(parseISO(r.start), new Date(selectedDay))
    )
    if (rec) {
      setEntryTime(parseISO(rec.start))
      setExitTime(parseISO(rec.end))
    } else {
      setEntryTime(null)
      setExitTime(null)
    }
  }, [selectedDay, filteredEntries])

  const buildDate = (dateString, hours, minutes) => {
    const [y, m, d] = dateString.split('-').map(n => parseInt(n, 10))
    return new Date(y, m - 1, d, hours, minutes, 0, 0)
  }

  const onSelectEntry = () => {
    const now = new Date()
    const defaultDT = buildDate(
      selectedDay,
      now.getHours(),
      now.getMinutes()
    )
    setTimeTarget('entry')
    setTempTime(entryTime || defaultDT)
  }

  const onSelectExit = () => {
    const now = new Date()
    const defaultDT = buildDate(
      selectedDay,
      now.getHours(),
      now.getMinutes()
    )
    setTimeTarget('exit')
    setTempTime(exitTime || defaultDT)
  }

  const saveRecord = () => {
    if (timeTarget && tempTime) {
      if (timeTarget === 'entry') setEntryTime(tempTime)
      else setExitTime(tempTime)
      setTempTime(null)
      setTimeTarget(null)
      return
    }
    if (!entryTime || !exitTime) return

    let exit = exitTime
    if (exit <= entryTime) {
      exit = new Date(exit.getTime() + 24 * 3600 * 1000)
    }

    const existing = filteredEntries.find(r =>
      isSameDay(parseISO(r.start), new Date(selectedDay))
    )
    const rec = {
      id:     existing ? existing.id : uuidv4(),
      jobId:  selectedJobId,
      start:  entryTime.toISOString(),
      end:    exit.toISOString()
    }

    if (existing) updateEntry(rec)
    else addEntry(rec)

    Alert.alert('Guardado', 'Registro actualizado correctamente.')
  }

  const deleteRecord = () => {
    Alert.alert(
      'Eliminar registro',
      '¿Quieres eliminar el fichaje de este día?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            const existing = filteredEntries.find(r =>
              isSameDay(parseISO(r.start), new Date(selectedDay))
            )
            if (existing) {
              deleteEntry(existing.id)
              setEntryTime(null)
              setExitTime(null)
              Alert.alert('Eliminado', 'Registro borrado correctamente.')
            }
          }
        }
      ]
    )
  }

  // Marcadores para el calendario
  const markedDates = {}
  filteredEntries.forEach(r => {
    const d = format(parseISO(r.start), 'yyyy-MM-dd')
    markedDates[d] = { marked: true, dotColor: '#3B82F6' }
  })
  markedDates[selectedDay] = {
    ...(markedDates[selectedDay] || {}),
    selected: true,
    selectedColor: '#3B82F6'
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={true}
    >
      <Calendar
        firstDay={1}
        markedDates={markedDates}
        onDayPress={day => setSelectedDay(day.dateString)}
      />

      <Divider style={{ marginVertical: 16 }} />

      <Text style={styles.label}>
        Fecha: {format(new Date(selectedDay), 'dd/MM/yyyy')}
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

      {filteredEntries.some(r =>
        isSameDay(parseISO(r.start), new Date(selectedDay))
      ) && (
        <Button
          mode="text"
          icon="delete"
          onPress={deleteRecord}
          style={styles.deleteBtn}
        >
          Eliminar registro
        </Button>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#F3F4F6' },
  contentContainer: { padding: 16 },
  anchor:           { marginLeft: 16, padding: 8 },
  anchorText:       { fontSize: 16, fontWeight: '500' },
  label:            { textAlign: 'center', marginBottom: 12, fontWeight: '600' },
  btn:              { marginBottom: 12 },
  saveBtn:          { marginTop: 8 },
  deleteBtn:        { marginTop: 4, alignSelf: 'center' }
})
