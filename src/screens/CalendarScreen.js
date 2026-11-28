// src/screens/CalendarScreen.js
//
// Calendario de turnos: cada día puede tener varios turnos, cada uno con su
// perfil de trabajo. Se pueden añadir, editar y borrar.

import React, { useState, useEffect, useContext, useMemo } from 'react'
import { View, StyleSheet, ScrollView } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Text,
  Button,
  Divider,
  List,
  IconButton,
  Dialog,
  Portal,
  Chip,
  HelperText,
  Snackbar,
  TextInput
} from 'react-native-paper'
import { TimePickerModal } from 'react-native-paper-dates'
import { useRoute, useNavigation } from '@react-navigation/native'
import { Calendar, LocaleConfig } from 'react-native-calendars'
import { format, parseISO } from 'date-fns'
import { AppContext } from '../context/AppContext'
import {
  buildShift,
  shiftsOnDay,
  findOverlap,
  shiftHours,
  shiftLabel,
  jobForShift,
  frequentShifts
} from '../utils/shifts'

// Configuración locale español
LocaleConfig.locales['es'] = {
  monthNames: ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],
  monthNamesShort: ['ene.','feb.','mar.','abr.','may.','jun.','jul.','ago.','sep.','oct.','nov.','dic.'],
  dayNames: ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'],
  dayNamesShort: ['dom.','lun.','mar.','mié.','jue.','vie.','sáb.'],
  today: 'Hoy'
}
LocaleConfig.defaultLocale = 'es'

const SHIFT_DOT   = { key: 'turno', color: '#3B82F6' }
const HOLIDAY_DOT = { key: 'festivo', color: '#DC2626' }

const pad = n => String(n).padStart(2, '0')
const hmLabel = t => (t ? `${pad(t.hours)}:${pad(t.minutes)}` : '--:--')
const hmFromIso = iso => {
  const d = parseISO(iso)
  return { hours: d.getHours(), minutes: d.getMinutes() }
}

export default function CalendarScreen() {
  const insets = useSafeAreaInsets()
  const { entries, jobs, holidayList, addEntry, updateEntry, deleteEntry } = useContext(AppContext)
  const route      = useRoute()
  const navigation = useNavigation()

  const [selectedDay, setSelectedDay] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [snack, setSnack]             = useState('')

  // Formulario de turno (null = cerrado)
  const [form, setForm]         = useState(null) // { id?, jobId, from, to }
  const [picker, setPicker]     = useState(null) // 'from' | 'to' | null
  const [formError, setFormError] = useState('')
  const [toDelete, setToDelete] = useState(null)
  const [copied, setCopied]     = useState(null) // turno copiado para pegar en otro día

  // Si se llega desde «Fichar» con un día concreto, lo seleccionamos.
  useEffect(() => {
    if (route.params?.date) setSelectedDay(route.params.date)
  }, [route.params?.date])

  const dayShifts = useMemo(() => shiftsOnDay(entries, selectedDay), [entries, selectedDay])

  // Puntos: azul = hay turnos, rojo = festivo
  const marked = useMemo(() => {
    const m = {}
    const add = (day, dot) => {
      m[day] = m[day] || { dots: [] }
      if (!m[day].dots.some(d => d.key === dot.key)) m[day].dots.push(dot)
    }
    entries.forEach(r => add(format(parseISO(r.start), 'yyyy-MM-dd'), SHIFT_DOT))
    holidayList.forEach(h => add(h.date, HOLIDAY_DOT))
    m[selectedDay] = { dots: [], ...(m[selectedDay] || {}), selected: true, selectedColor: '#3B82F6' }
    return m
  }, [entries, holidayList, selectedDay])

  const holiday = holidayList.find(h => h.date === selectedDay)

  const lastJobId = useMemo(() => {
    const last = [...entries].sort((a, b) => parseISO(b.start) - parseISO(a.start))[0]
    return last?.jobId && jobs.some(j => j.id === last.jobId) ? last.jobId : jobs[0]?.id
  }, [entries, jobs])

  const frequent = useMemo(() => frequentShifts(entries), [entries])

  const openNew = () => {
    setFormError('')
    setForm({ jobId: lastJobId, from: null, to: null, note: '', breakMinutes: '' })
  }

  const openEdit = shift => {
    setFormError('')
    setForm({
      id:    shift.id,
      jobId: jobForShift(shift, jobs)?.id,
      from:  hmFromIso(shift.start),
      to:    hmFromIso(shift.end),
      note:  shift.note || '',
      breakMinutes: shift.breakMinutes ? String(shift.breakMinutes) : ''
    })
  }

  const saveForm = () => {
    if (!form.from || !form.to) {
      setFormError('Selecciona la hora de entrada y la de salida.')
      return
    }
    if (form.from.hours === form.to.hours && form.from.minutes === form.to.minutes) {
      setFormError('La entrada y la salida no pueden ser a la misma hora.')
      return
    }
    const brk = form.breakMinutes === '' ? 0 : Number(form.breakMinutes)
    if (!Number.isInteger(brk) || brk < 0) {
      setFormError('El descanso tiene que ser un número entero de minutos.')
      return
    }
    const shift = {
      ...(form.id ? entries.find(e => e.id === form.id) : {}),
      ...buildShift(selectedDay, form.from, form.to),
      jobId: form.jobId || null,
      note:  form.note?.trim() || undefined,
      breakMinutes: brk || undefined
    }
    if (brk && shiftHours({ ...shift, breakMinutes: 0 }) * 60 <= brk) {
      setFormError('El descanso no puede durar más que el turno.')
      return
    }
    const clash = findOverlap(shift, entries)
    if (clash) {
      setFormError(`Se solapa con el turno ${shiftLabel(clash)} del ${format(parseISO(clash.start), 'dd/MM')}.`)
      return
    }
    if (form.id) updateEntry(shift)
    else addEntry(shift)
    setForm(null)
    setSnack(form.id ? 'Turno actualizado' : 'Turno guardado')
  }

  const copyShift = shift => {
    setCopied(shift)
    setSnack('Turno copiado: elige otro día y pulsa «Pegar»')
  }

  const pasteShift = () => {
    const { id, start, end, ...rest } = copied
    const shift = { ...rest, ...buildShift(selectedDay, hmFromIso(start), hmFromIso(end)) }
    const clash = findOverlap(shift, entries)
    if (clash) {
      setSnack(`No se puede pegar: se solapa con ${shiftLabel(clash)}`)
      return
    }
    addEntry(shift)
    setSnack('Turno pegado')
  }

  const confirmDelete = () => {
    deleteEntry(toDelete.id)
    setToDelete(null)
    setSnack('Turno eliminado')
  }

  const totalDay = dayShifts.reduce((sum, s) => sum + shiftHours(s), 0)

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <Calendar
          testID="calendar"
          firstDay={1}
          current={selectedDay}
          markingType="multi-dot"
          markedDates={marked}
          onDayPress={day => setSelectedDay(day.dateString)}
        />
        <Divider style={{ marginVertical: 16 }} />

        <Text style={styles.label}>
          {format(parseISO(selectedDay), 'dd/MM/yyyy')}
          {dayShifts.length > 0 && ` · ${totalDay.toFixed(2).replace(".", ",")} h`}
        </Text>

        {holiday && (
          <Text style={styles.holiday} testID="holiday-label">Festivo {holiday.kind}: {holiday.name}</Text>
        )}

        {dayShifts.length === 0 && (
          <Text style={styles.empty}>No hay turnos este día.</Text>
        )}

        {dayShifts.map(shift => (
          <List.Item
            key={shift.id}
            testID="shift-item"
            style={styles.shift}
            title={shiftLabel(shift)}
            titleNumberOfLines={2}
            description={`${jobForShift(shift, jobs)?.name || 'Sin perfil'} · ${shiftHours(shift).toFixed(2).replace(".", ",")} h${shift.breakMinutes ? ` (descanso ${shift.breakMinutes} min)` : ''}${shift.note ? `\n${shift.note}` : ''}`}
            descriptionNumberOfLines={3}
            left={props => <List.Icon {...props} icon="clock-outline" />}
            right={() => (
              <View style={styles.actions}>
                <IconButton icon="content-copy" accessibilityLabel="Copiar turno" onPress={() => copyShift(shift)} />
                <IconButton icon="pencil" accessibilityLabel="Editar turno" onPress={() => openEdit(shift)} />
                <IconButton icon="delete" accessibilityLabel="Eliminar turno" onPress={() => setToDelete(shift)} />
              </View>
            )}
            onPress={() => openEdit(shift)}
          />
        ))}

        <Button mode="contained" icon="plus" onPress={openNew} style={styles.addBtn}>
          Añadir turno
        </Button>

        {copied && (
          <View style={styles.pasteRow}>
            <Button mode="outlined" icon="content-paste" onPress={pasteShift} style={styles.pasteBtn}>
              Pegar {shiftLabel(copied)}
            </Button>
            <IconButton icon="close" accessibilityLabel="Olvidar turno copiado" onPress={() => setCopied(null)} />
          </View>
        )}

        {jobs.length === 0 && (
          <Button mode="text" onPress={() => navigation.navigate('Configurar')}>
            Aún no tienes perfiles de trabajo: crea uno en Configurar
          </Button>
        )}
      </ScrollView>

      <Portal>
        {/* Formulario de turno */}
        <Dialog visible={!!form && !picker} onDismiss={() => setForm(null)}>
          <Dialog.Title>{form?.id ? 'Editar turno' : 'Nuevo turno'}</Dialog.Title>
          <Dialog.Content>
            {!form?.id && frequent.length > 0 && (
              <>
                <Text style={styles.fieldLabel}>Frecuentes</Text>
                <View style={styles.chips}>
                  {frequent.map((f, i) => {
                    const name = jobs.find(j => j.id === f.jobId)?.name
                    const label = `${hmLabel(f.from)}–${hmLabel(f.to)}${name && jobs.length > 1 ? ` · ${name}` : ''}`
                    return (
                      <Chip key={i} icon="history" compact style={styles.chip}
                        accessibilityLabel={`Frecuente: ${label}`}
                        onPress={() => {
                          setFormError('')
                          setForm(fm => ({ ...fm, from: f.from, to: f.to,
                            jobId: jobs.some(j => j.id === f.jobId) ? f.jobId : fm.jobId }))
                        }}>
                        {label}
                      </Chip>
                    )
                  })}
                </View>
              </>
            )}
            {jobs.length > 0 && (
              <>
                <Text style={styles.fieldLabel}>Perfil de trabajo</Text>
                <View style={styles.chips}>
                  {jobs.map(job => (
                    <Chip
                      key={job.id}
                      selected={form?.jobId === job.id}
                      showSelectedOverlay
                      onPress={() => setForm(f => ({ ...f, jobId: job.id }))}
                      accessibilityLabel={`Perfil: ${job.name || `Perfil ${job.id}`}`}
                      style={styles.chip}
                    >
                      {job.name || `Perfil ${job.id}`}
                    </Chip>
                  ))}
                </View>
              </>
            )}
            <Button mode="outlined" onPress={() => setPicker('from')} style={styles.timeBtn}>
              Entrada: {hmLabel(form?.from)}
            </Button>
            <Button mode="outlined" onPress={() => setPicker('to')} style={styles.timeBtn}>
              Salida: {hmLabel(form?.to)}
            </Button>
            {form?.from && form?.to &&
              (form.to.hours * 60 + form.to.minutes) < (form.from.hours * 60 + form.from.minutes) && (
              <HelperText type="info" visible>La salida es al día siguiente.</HelperText>
            )}
            <TextInput
              mode="outlined"
              label="Descanso no retribuido (min)"
              accessibilityLabel="Descanso en minutos"
              keyboardType="number-pad"
              value={form?.breakMinutes || ''}
              onChangeText={t => setForm(f => ({ ...f, breakMinutes: t.replace(/[^0-9]/g, '').slice(0, 4) }))}
              style={styles.note}
            />
            <TextInput
              mode="outlined"
              label="Nota (opcional)"
              accessibilityLabel="Nota del turno"
              value={form?.note || ''}
              onChangeText={note => setForm(f => ({ ...f, note }))}
              maxLength={200}
              style={styles.note}
            />
            {!!formError && <HelperText type="error" visible>{formError}</HelperText>}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setForm(null)}>Cancelar</Button>
            <Button onPress={saveForm}>Guardar</Button>
          </Dialog.Actions>
        </Dialog>

        {/* Confirmación de borrado */}
        <Dialog visible={!!toDelete} onDismiss={() => setToDelete(null)}>
          <Dialog.Title>Eliminar turno</Dialog.Title>
          <Dialog.Content>
            <Text>¿Eliminar el turno {toDelete && shiftLabel(toDelete)}?</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setToDelete(null)}>Cancelar</Button>
            <Button textColor="#DC2626" onPress={confirmDelete}>Eliminar</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <TimePickerModal
        visible={!!picker}
        locale="es"
        use24HourClock
        defaultInputType="keyboard"
        label={picker === 'from' ? 'Hora de entrada' : 'Hora de salida'}
        cancelLabel="Cancelar"
        confirmLabel="Aceptar"
        hours={form?.[picker]?.hours ?? new Date().getHours()}
        minutes={form?.[picker]?.minutes ?? 0}
        onDismiss={() => setPicker(null)}
        onConfirm={time => {
          setForm(f => ({ ...f, [picker]: time }))
          setFormError('')
          setPicker(null)
        }}
      />

      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={2000}>
        {snack}
      </Snackbar>
    </View>
  )
}

const styles = StyleSheet.create({
  screen:     { flex: 1, backgroundColor: '#F3F4F6' },
  container:  { padding: 16, paddingBottom: 32 },
  label:      { textAlign: 'center', marginBottom: 12, fontWeight: '600' },
  empty:      { textAlign: 'center', color: '#6B7280', marginBottom: 12 },
  holiday:    { textAlign: 'center', color: '#DC2626', marginBottom: 12 },
  shift:      { backgroundColor: '#fff', borderRadius: 8, marginBottom: 8 },
  actions:    { flexDirection: 'row', alignItems: 'center' },
  addBtn:     { marginTop: 8 },
  pasteRow:   { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  pasteBtn:   { flex: 1 },
  fieldLabel: { marginBottom: 8, fontWeight: '500' },
  chips:      { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 },
  chip:       { marginRight: 8, marginBottom: 8 },
  timeBtn:    { marginBottom: 8 },
  note:       { marginTop: 4 }
})
