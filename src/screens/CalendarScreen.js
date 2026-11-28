// src/screens/CalendarScreen.js
//
// Calendario de turnos: cada día puede tener varios turnos, cada uno con su
// perfil de trabajo. Se pueden añadir, editar y borrar.

import React, { useState, useEffect, useContext, useMemo } from 'react'
import { View, ScrollView } from 'react-native'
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
  TextInput,
  TouchableRipple,
  useTheme
} from 'react-native-paper'
import { TimePickerModal } from 'react-native-paper-dates'
import { useRoute, useNavigation } from '@react-navigation/native'
import { Calendar, LocaleConfig } from 'react-native-calendars'
import { format, parseISO, startOfMonth, addMonths } from 'date-fns'
import { es } from 'date-fns/locale'
import { MaterialCommunityIcons } from '@expo/vector-icons'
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
import { entriesBetween } from '../utils/periods'
import { calcPayroll } from '../utils/payroll'
import ScreenHeader from '../components/ScreenHeader'
import { font, cardStyle, jobColor, makeStyles } from '../theme'

// Configuración locale español
LocaleConfig.locales['es'] = {
  monthNames: ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],
  monthNamesShort: ['ene.','feb.','mar.','abr.','may.','jun.','jul.','ago.','sep.','oct.','nov.','dic.'],
  dayNames: ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'],
  dayNamesShort: ['dom.','lun.','mar.','mié.','jue.','vie.','sáb.'],
  today: 'Hoy'
}
LocaleConfig.defaultLocale = 'es'

const capitalize = t => t.charAt(0).toUpperCase() + t.slice(1)
const num = n => (n || 0).toFixed(2).replace('.', ',')

const pad = n => String(n).padStart(2, '0')
const hmLabel = t => (t ? `${pad(t.hours)}:${pad(t.minutes)}` : '--:--')
const hmFromIso = iso => {
  const d = parseISO(iso)
  return { hours: d.getHours(), minutes: d.getMinutes() }
}

export default function CalendarScreen() {
  const insets = useSafeAreaInsets()
  const theme  = useTheme()
  const styles = useStyles()
  const { entries, jobs, holidays = [], holidayList, addEntry, updateEntry, deleteEntry } = useContext(AppContext)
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
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(new Date()))

  // Si se llega desde «Fichar» con un día concreto, lo seleccionamos.
  useEffect(() => {
    if (route.params?.date) {
      setSelectedDay(route.params.date)
      setVisibleMonth(startOfMonth(parseISO(route.params.date)))
    }
  }, [route.params?.date])

  const dayShifts = useMemo(() => shiftsOnDay(entries, selectedDay), [entries, selectedDay])

  // Resumen del mes que se ve en el calendario
  const monthTotals = useMemo(() => {
    const list = entriesBetween(entries, visibleMonth, addMonths(visibleMonth, 1))
    const t = calcPayroll(list, jobs, holidays, { includeMonthly: true }).total
    return { shifts: list.length, hours: t.hours.total, net: t.net }
  }, [entries, jobs, holidays, visibleMonth])

  // Puntos: uno por perfil de trabajo con su color; rojo = festivo
  const marked = useMemo(() => {
    const m = {}
    const add = (day, dot) => {
      m[day] = m[day] || { dots: [] }
      if (!m[day].dots.some(d => d.key === dot.key)) m[day].dots.push(dot)
    }
    entries.forEach(r => {
      const id = jobForShift(r, jobs)?.id
      add(format(parseISO(r.start), 'yyyy-MM-dd'), { key: `job-${id}`, color: jobColor(jobs, id), selectedDotColor: '#FFFFFF' })
    })
    holidayList.forEach(h => add(h.date, { key: 'festivo', color: theme.colors.holiday, selectedDotColor: '#FFFFFF' }))
    m[selectedDay] = { dots: [], ...(m[selectedDay] || {}), selected: true, selectedColor: theme.colors.primary }
    return m
  }, [entries, jobs, holidayList, selectedDay, theme])

  const calendarTheme = useMemo(() => ({
    calendarBackground:         theme.colors.surface,
    dayTextColor:               theme.colors.onSurface,
    textDisabledColor:          theme.dark ? '#4B5563' : '#C4C8D0',
    monthTextColor:             theme.colors.onSurface,
    arrowColor:                 theme.colors.primary,
    todayTextColor:             theme.colors.primary,
    selectedDayBackgroundColor: theme.colors.primary,
    selectedDayTextColor:       theme.colors.onPrimary,
    textSectionTitleColor:      theme.colors.muted,
    textDayFontFamily:          font.regular,
    textMonthFontFamily:        font.semibold,
    textDayHeaderFontFamily:    font.medium,
    textMonthFontWeight:        '400',
    textDayHeaderFontWeight:    '400',
    textMonthFontSize:          16,
    textDayHeaderFontSize:      12
  }), [theme])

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
        <ScreenHeader
          title="Calendario"
          subtitle={capitalize(format(new Date(), "EEEE d 'de' MMMM", { locale: es }))}
        />

        <View style={styles.hero} testID="month-hero">
          <Text style={styles.heroLabel}>{capitalize(format(visibleMonth, 'MMMM yyyy', { locale: es }))}</Text>
          <View style={styles.heroRow}>
            <View style={[styles.heroStat, styles.heroStatHours]}>
              <Text style={styles.heroValue}>{num(monthTotals.hours)}<Text style={styles.heroUnit}> h</Text></Text>
              <Text style={styles.heroCaption}>Horas</Text>
            </View>
            <View style={styles.heroStat}>
              <Text style={styles.heroValue}>{monthTotals.shifts}</Text>
              <Text style={styles.heroCaption}>Turnos</Text>
            </View>
            <View style={[styles.heroStat, styles.heroStatWide]}>
              <Text style={styles.heroValue}>{num(monthTotals.net)}<Text style={styles.heroUnit}> €</Text></Text>
              <Text style={styles.heroCaption}>Neto estimado</Text>
            </View>
          </View>
        </View>

        <View style={styles.calendarCard}>
          <Calendar
            key={theme.dark ? 'dark' : 'light'}
            testID="calendar"
            firstDay={1}
            current={selectedDay}
            markingType="multi-dot"
            markedDates={marked}
            theme={calendarTheme}
            onDayPress={day => setSelectedDay(day.dateString)}
            onMonthChange={m => setVisibleMonth(startOfMonth(parseISO(m.dateString)))}
          />
        </View>

        <View style={styles.dayHeader}>
          <Text style={styles.dayTitle}>
            {capitalize(format(parseISO(selectedDay), "EEEE d 'de' MMMM", { locale: es }))}
          </Text>
          {dayShifts.length > 0 && (
            <View style={styles.pill}><Text style={styles.pillText}>{num(totalDay)} h</Text></View>
          )}
        </View>

        {holiday && (
          <View style={styles.holiday}>
            <MaterialCommunityIcons name="party-popper" size={16} color={theme.colors.holiday} />
            <Text style={styles.holidayText} testID="holiday-label">Festivo {holiday.kind}: {holiday.name}</Text>
          </View>
        )}

        {dayShifts.length === 0 && (
          <Text style={styles.empty}>No hay turnos este día.</Text>
        )}

        {dayShifts.map(shift => {
          const job = jobForShift(shift, jobs)
          return (
            <TouchableRipple key={shift.id} testID="shift-item" style={styles.shift} borderless
              onPress={() => openEdit(shift)} accessibilityLabel={`Turno ${shiftLabel(shift)}`}>
              <View style={styles.shiftRow}>
                <View style={[styles.shiftBar, { backgroundColor: jobColor(jobs, job?.id) }]} />
                <View style={styles.shiftBody}>
                  <Text style={styles.shiftTime}>{shiftLabel(shift)}</Text>
                  <Text style={styles.shiftMeta}>
                    {job?.name || 'Sin perfil'} · {num(shiftHours(shift))} h
                    {shift.breakMinutes ? ` · descanso ${shift.breakMinutes} min` : ''}
                  </Text>
                  {!!shift.note && <Text style={styles.shiftNote} numberOfLines={2}>{shift.note}</Text>}
                </View>
                <IconButton icon="content-copy" size={20} iconColor={theme.colors.muted} accessibilityLabel="Copiar turno" onPress={() => copyShift(shift)} />
                <IconButton icon="pencil-outline" size={20} iconColor={theme.colors.muted} accessibilityLabel="Editar turno" onPress={() => openEdit(shift)} />
                <IconButton icon="trash-can-outline" size={20} iconColor={theme.colors.error} accessibilityLabel="Eliminar turno" onPress={() => setToDelete(shift)} />
              </View>
            </TouchableRipple>
          )
        })}

        <Button mode="contained" icon="plus" onPress={openNew} style={styles.addBtn}
          contentStyle={styles.addBtnContent} labelStyle={styles.addBtnLabel}>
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
                      icon={({ size }) => <MaterialCommunityIcons name="circle" size={size - 6} color={jobColor(jobs, job.id)} />}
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
            <Button textColor={theme.colors.error} onPress={confirmDelete}>Eliminar</Button>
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

const useStyles = makeStyles(t => ({
  screen:       { flex: 1, backgroundColor: t.colors.background },
  container:    { padding: 16, paddingBottom: 32 },

  hero:         { backgroundColor: t.dark ? t.colors.primaryContainer : t.colors.primary, borderRadius: 20, padding: 18, marginBottom: 16 },
  heroLabel:    { fontFamily: font.medium, fontSize: 13, color: t.dark ? t.colors.onPrimaryContainer : '#E0E7FF', marginBottom: 10 },
  heroRow:      { flexDirection: 'row' },
  heroStat:     { flex: 0.8 },
  heroStatHours:{ flex: 1.3 },
  heroStatWide: { flex: 1.5 },
  heroValue:    { fontFamily: font.bold, fontSize: 24, color: t.dark ? t.colors.onPrimaryContainer : '#FFFFFF', fontVariant: ['tabular-nums'] },
  heroUnit:     { fontFamily: font.medium, fontSize: 15, color: t.dark ? t.colors.onPrimaryContainer : '#FFFFFF' },
  heroCaption:  { fontFamily: font.regular, fontSize: 12, color: t.dark ? t.colors.onPrimaryContainer : '#C7D2FE', marginTop: 2 },

  calendarCard: { ...cardStyle(t), padding: 6, overflow: 'hidden', marginBottom: 20 },

  dayHeader:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  dayTitle:     { fontFamily: font.semibold, fontSize: 17, color: t.colors.onSurface },
  pill:         { backgroundColor: t.colors.primaryContainer, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  pillText:     { fontFamily: font.semibold, fontSize: 13, color: t.colors.onPrimaryContainer },
  empty:        { fontFamily: font.regular, color: t.colors.muted, marginBottom: 12 },
  holiday:      { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  holidayText:  { fontFamily: font.medium, color: t.colors.holiday, marginLeft: 6 },

  shift:        { ...cardStyle(t), marginBottom: 10 },
  shiftRow:     { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingLeft: 12, paddingRight: 4 },
  shiftBar:     { width: 4, alignSelf: 'stretch', borderRadius: 2, marginRight: 12 },
  shiftBody:    { flex: 1 },
  shiftTime:    { fontFamily: font.semibold, fontSize: 16, color: t.colors.onSurface, fontVariant: ['tabular-nums'] },
  shiftMeta:    { fontFamily: font.regular, fontSize: 13, color: t.colors.muted, marginTop: 2 },
  shiftNote:    { fontFamily: font.regular, fontSize: 13, color: t.colors.onSurfaceVariant, marginTop: 4, fontStyle: 'italic' },

  addBtn:       { marginTop: 6, borderRadius: 14 },
  addBtnContent:{ height: 50 },
  addBtnLabel:  { fontFamily: font.semibold, fontSize: 15 },
  pasteRow:     { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  pasteBtn:     { flex: 1, borderRadius: 14 },
  fieldLabel:   { marginBottom: 8, fontFamily: font.medium },
  chips:        { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 },
  chip:         { marginRight: 8, marginBottom: 8 },
  timeBtn:      { marginBottom: 8 },
  note:         { marginTop: 4 }
}))
