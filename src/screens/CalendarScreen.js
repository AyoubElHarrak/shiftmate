// src/screens/CalendarScreen.js
//
// Calendario de turnos: cada día puede tener varios turnos, cada uno con su
// perfil de trabajo. Se pueden añadir, editar y borrar. Los días también se
// pueden marcar como vacaciones, baja o día libre, con el saldo de vacaciones
// del año. Los turnos planificados (aún no trabajados) se ven con borde
// discontinuo y se pueden confirmar cuando se hacen.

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
  SegmentedButtons,
  useTheme
} from 'react-native-paper'
import { useRoute, useNavigation } from '@react-navigation/native'
import { Calendar, LocaleConfig } from 'react-native-calendars'
import { format, parseISO, startOfMonth, addMonths, addDays, differenceInCalendarDays } from 'date-fns'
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
import { forecastPeriod, pastPlanned } from '../utils/planned'
import {
  ABSENCE_TYPES,
  ABSENCE_KEYS,
  daysInRange,
  countVacationDays,
  vacationBalance,
  vacationConfig
} from '../utils/absences'
import { rosterConfig, generateRoster, addToPattern, clampWeeks, TYPE_KEYS, TYPE_COLORS, PRESETS, FREE } from '../utils/rosters'
import ScreenHeader from '../components/ScreenHeader'
import HideMoneyButton from '../components/HideMoneyButton'
import { weekText, shareText } from '../utils/shareWeek'
import { useT, getLanguage, dec, moneyNum, capitalize, dayLong, dayShort, monthYear } from '../i18n'
import ClockReminder from '../components/ClockReminder'
import { warningText } from '../components/WorkLimitsCard'
import ShiftSwaps from '../components/ShiftSwaps'
import IcsExport from '../components/IcsExport'
import { dayWarnings } from '../utils/workLimits'
import TimePickerSheet from '../components/TimePickerSheet'
import { font, cardStyle, jobColor, makeStyles } from '../theme'

// Nombres de meses y días del calendario en los tres idiomas
LocaleConfig.locales['es'] = {
  monthNames: ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],
  monthNamesShort: ['ene.','feb.','mar.','abr.','may.','jun.','jul.','ago.','sep.','oct.','nov.','dic.'],
  dayNames: ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'],
  dayNamesShort: ['dom.','lun.','mar.','mié.','jue.','vie.','sáb.'],
  today: 'Hoy'
}
LocaleConfig.locales['en'] = {
  monthNames: ['January','February','March','April','May','June','July','August','September','October','November','December'],
  monthNamesShort: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
  dayNames: ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],
  dayNamesShort: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],
  today: 'Today'
}
LocaleConfig.locales['ca'] = {
  monthNames: ['gener','febrer','març','abril','maig','juny','juliol','agost','setembre','octubre','novembre','desembre'],
  monthNamesShort: ['gen.','febr.','març','abr.','maig','juny','jul.','ag.','set.','oct.','nov.','des.'],
  dayNames: ['diumenge','dilluns','dimarts','dimecres','dijous','divendres','dissabte'],
  dayNamesShort: ['dg.','dl.','dt.','dc.','dj.','dv.','ds.'],
  today: 'Avui'
}

const num = n => dec(n)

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
  const t      = useT()
  LocaleConfig.defaultLocale = getLanguage()
  const {
    entries, jobs, holidays = [], holidayList, addEntry, updateEntry, deleteEntry,
    absences = {}, markAbsence, clearAbsence, settings = {}, setVacationConfig,
    planned = [], addPlanned, updatePlanned, deletePlanned, confirmPlanned, setRosterConfig
  } = useContext(AppContext)
  const route      = useRoute()
  const navigation = useNavigation()

  const [selectedDay, setSelectedDay] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [snack, setSnack]             = useState('')

  // Formulario de turno (null = cerrado)
  const [form, setForm]         = useState(null) // { id?, kind: 'worked'|'planned', jobId, from, to }
  const [picker, setPicker]     = useState(null) // 'from' | 'to' | null
  const [formError, setFormError] = useState('')
  const [toDelete, setToDelete] = useState(null) // { shift, planned }
  const [copied, setCopied]     = useState(null) // turno copiado para pegar en otro día
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(new Date()))
  const [absenceForm, setAbsenceForm] = useState(null) // { type, to }
  const [vacationForm, setVacationForm] = useState(null) // { allowance, mode }
  const [roster, setRoster] = useState(null)             // cuadrante rotativo en edición
  const [rosterPicker, setRosterPicker] = useState(null) // { key: 'M'|'T'|'N', field: 'from'|'to' }
  const [icsOpen, setIcsOpen] = useState(false)

  // Si se llega desde «Fichar» con un día concreto, lo seleccionamos.
  useEffect(() => {
    if (route.params?.date) {
      setSelectedDay(route.params.date)
      setVisibleMonth(startOfMonth(parseISO(route.params.date)))
    }
  }, [route.params?.date])

  const dayShifts  = useMemo(() => shiftsOnDay(entries, selectedDay), [entries, selectedDay])
  const dayPlanned = useMemo(() => shiftsOnDay(planned, selectedDay), [planned, selectedDay])
  const today      = format(new Date(), 'yyyy-MM-dd')
  const pending    = useMemo(() => pastPlanned(planned), [planned])

  // Resumen del mes que se ve en el calendario (y previsión con lo planificado)
  const monthTotals = useMemo(() => {
    const to = addMonths(visibleMonth, 1)
    const f = forecastPeriod(entries, planned, jobs, holidays, visibleMonth, to, { includeMonthly: true, month: visibleMonth })
    return {
      shifts: entriesBetween(entries, visibleMonth, to).length,
      hours: f.worked.hours.total,
      net: f.worked.net,
      planned: f.plannedCount,
      forecastNet: f.forecast.net,
      forecastHours: f.forecast.hours.total
    }
  }, [entries, planned, jobs, holidays, visibleMonth])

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
    planned.forEach(r => {
      const id = jobForShift(r, jobs)?.id
      add(format(parseISO(r.start), 'yyyy-MM-dd'), { key: `plan-${id}`, color: `${jobColor(jobs, id)}66`, selectedDotColor: '#C7D2FE' })
    })
    holidayList.forEach(h => add(h.date, { key: 'festivo', color: theme.colors.holiday, selectedDotColor: '#FFFFFF' }))
    Object.entries(absences).forEach(([day, type]) =>
      add(day, { key: 'ausencia', color: ABSENCE_TYPES[type].color, selectedDotColor: '#FFFFFF' }))
    m[selectedDay] = { dots: [], ...(m[selectedDay] || {}), selected: true, selectedColor: theme.colors.primary }
    return m
  }, [entries, planned, jobs, holidayList, absences, selectedDay, theme])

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
  const absence = absences[selectedDay] ? ABSENCE_TYPES[absences[selectedDay]] : null

  const balance = useMemo(
    () => vacationBalance(absences, visibleMonth.getFullYear(), settings, holidays),
    [absences, visibleMonth, settings, holidays]
  )

  // Ausencias: del día seleccionado hasta `to`
  const absenceDays = absenceForm ? daysInRange(selectedDay, absenceForm.to) : []
  const absenceSpan = absenceDays.length
  const vacationCount = absenceForm?.type === 'vacation'
    ? countVacationDays(absenceDays, vacationConfig(settings).mode, holidays)
    : 0
  const openAbsence = () => setAbsenceForm({ type: absences[selectedDay] || 'vacation', to: selectedDay })
  const moveAbsenceEnd = delta => setAbsenceForm(f => {
    const to = format(addDays(parseISO(f.to), delta), 'yyyy-MM-dd')
    const span = differenceInCalendarDays(parseISO(to), parseISO(selectedDay))
    return span < 0 || span > 59 ? f : { ...f, to }
  })
  const saveAbsence = () => {
    markAbsence(absenceDays, absenceForm.type)
    const label = t(ABSENCE_TYPES[absenceForm.type].label)
    setSnack(absenceSpan > 1 ? t('{label}: {n} días marcados', { label, n: absenceSpan }) : t('Día marcado: {label}', { label: label.toLowerCase() }))
    setAbsenceForm(null)
  }
  const removeAbsence = () => {
    clearAbsence([selectedDay])
    setAbsenceForm(null)
    setSnack(t('Marca quitada'))
  }

  const lastJobId = useMemo(() => {
    const last = [...entries].sort((a, b) => parseISO(b.start) - parseISO(a.start))[0]
    return last?.jobId && jobs.some(j => j.id === last.jobId) ? last.jobId : jobs[0]?.id
  }, [entries, jobs])

  const frequent = useMemo(() => frequentShifts(entries), [entries])

  // Los días futuros se planifican; los de hoy o antes, se apuntan como trabajados
  const defaultKind = selectedDay > today ? 'planned' : 'worked'

  const openNew = () => {
    setFormError('')
    setForm({ kind: defaultKind, jobId: lastJobId, from: null, to: null, note: '', breakMinutes: '' })
  }

  const openEdit = (shift, isPlanned = false) => {
    setFormError('')
    setForm({
      id:    shift.id,
      kind:  isPlanned ? 'planned' : 'worked',
      jobId: jobForShift(shift, jobs)?.id,
      from:  hmFromIso(shift.start),
      to:    hmFromIso(shift.end),
      note:  shift.note || '',
      breakMinutes: shift.breakMinutes ? String(shift.breakMinutes) : ''
    })
  }

  const saveForm = () => {
    if (!form.from || !form.to) {
      setFormError(t('Selecciona la hora de entrada y la de salida.'))
      return
    }
    if (form.from.hours === form.to.hours && form.from.minutes === form.to.minutes) {
      setFormError(t('La entrada y la salida no pueden ser a la misma hora.'))
      return
    }
    const brk = form.breakMinutes === '' ? 0 : Number(form.breakMinutes)
    if (!Number.isInteger(brk) || brk < 0) {
      setFormError(t('El descanso tiene que ser un número entero de minutos.'))
      return
    }
    const isPlanned = form.kind === 'planned'
    const source = isPlanned ? planned : entries
    const shift = {
      ...(form.id ? source.find(e => e.id === form.id) : {}),
      ...buildShift(selectedDay, form.from, form.to),
      jobId: form.jobId || null,
      note:  form.note?.trim() || undefined,
      breakMinutes: brk || undefined
    }
    if (brk && shiftHours({ ...shift, breakMinutes: 0 }) * 60 <= brk) {
      setFormError(t('El descanso no puede durar más que el turno.'))
      return
    }
    // Un planificado no puede chocar con nada; uno trabajado solo con otros
    // trabajados (los planificados con los que se solapa se sustituyen)
    const clash = findOverlap(shift, entries) || (isPlanned && findOverlap(shift, planned))
    if (clash) {
      setFormError(t('Se solapa con el turno {shift} del {date}.', { shift: shiftLabel(clash), date: format(parseISO(clash.start), 'dd/MM') }))
      return
    }
    if (isPlanned) {
      if (form.id) updatePlanned(shift)
      else addPlanned([shift])
    } else if (form.id) updateEntry(shift)
    else addEntry(shift)
    setForm(null)
    // Aviso si el turno no respeta los límites de jornada o descanso
    const others = list => list.filter(e => e.id !== shift.id)
    const day0 = parseISO(selectedDay)
    const warn = dayWarnings({
      entries: isPlanned ? entries : [...others(entries), shift],
      planned: isPlanned ? [...others(planned), shift] : planned,
      from: addDays(day0, -1), to: addDays(day0, 2), settings
    }).find(w => w.type !== 'streak' || w.day >= selectedDay)
    const done = form.id ? t('Turno actualizado') : isPlanned ? t('Turno planificado') : t('Turno guardado')
    setSnack(warn ? `${done}. ${t('Ojo')}: ${warningText(warn, settings)}` : done)
  }

  const confirmOne = shift => {
    const n = confirmPlanned(shift.id)
    setSnack(n ? t('Turno confirmado como trabajado') : t('Ya había un fichaje a esa hora: se ha quitado el planificado'))
  }
  const confirmPending = () => {
    const n = confirmPlanned(pending.map(p => p.id))
    setSnack(n === 1 ? t('1 turno confirmado') : t('{n} turnos confirmados', { n }))
  }

  const copyShift = shift => {
    setCopied(shift)
    setSnack(t('Turno copiado: elige otro día y pulsa «Pegar»'))
  }

  const pasteShift = () => {
    const { id, start, end, ...rest } = copied
    const shift = { ...rest, ...buildShift(selectedDay, hmFromIso(start), hmFromIso(end)) }
    const asPlan = defaultKind === 'planned'
    const clash = findOverlap(shift, entries) || (asPlan && findOverlap(shift, planned))
    if (clash) {
      setSnack(t('No se puede pegar: se solapa con {shift}', { shift: shiftLabel(clash) }))
      return
    }
    if (asPlan) addPlanned([shift])
    else addEntry(shift)
    setSnack(asPlan ? t('Turno pegado como planificado') : t('Turno pegado'))
  }

  // Cuadrante rotativo: se empieza en el día seleccionado
  const ROSTER_NAMES = { M: t('Mañana'), T: t('Tarde'), N: t('Noche'), L: t('Libre') }
  // Letra de cada turno tipo en el idioma actual (M T N L en español)
  const letters = keys => keys.split('').map(k => ROSTER_NAMES[k]?.charAt(0).toUpperCase() || k).join('')
  const openRoster = () => {
    const c = rosterConfig(settings)
    setRoster({ ...c, jobId: jobs.some(j => j.id === c.jobId) ? c.jobId : lastJobId })
  }
  const rosterShifts = useMemo(
    () => (roster ? generateRoster({ ...roster, startDay: selectedDay, absences }) : []),
    [roster, selectedDay, absences]
  )
  const applyRoster = () => {
    const { pattern, types, weeks, jobId } = roster
    setRosterConfig({ pattern, types, weeks, jobId })
    const r = addPlanned(rosterShifts)
    setRoster(null)
    setSnack(r.skipped
      ? t('{n} turnos planificados ({skipped} no, porque chocaban con otros)', { n: r.added, skipped: r.skipped })
      : t('{n} turnos planificados', { n: r.added }))
  }
  const clearPlannedFrom = () => {
    const ids = planned.filter(p => format(parseISO(p.start), 'yyyy-MM-dd') >= selectedDay).map(p => p.id)
    deletePlanned(ids)
    setRoster(null)
    setSnack(ids.length === 1 ? t('1 turno planificado borrado') : t('{n} turnos planificados borrados', { n: ids.length }))
  }
  const plannedFromHere = planned.filter(p => format(parseISO(p.start), 'yyyy-MM-dd') >= selectedDay).length

  const confirmDelete = () => {
    if (toDelete.planned) deletePlanned(toDelete.shift.id)
    else deleteEntry(toDelete.shift.id)
    setToDelete(null)
    setSnack(t('Turno eliminado'))
  }

  // Compartir los horarios de la semana del día elegido (sin importes)
  const shareWeek = async () => {
    try {
      const r = await shareText(weekText(selectedDay, { entries, planned, jobs, absences }))
      if (r === 'copied') setSnack(t('Turnos de la semana copiados: pégalos donde quieras'))
    } catch {
      setSnack(t('No se pudo compartir'))
    }
  }

  const totalDay = [...dayShifts, ...dayPlanned].reduce((sum, s) => sum + shiftHours(s), 0)

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenHeader
          title={t('Calendario')}
          subtitle={capitalize(dayLong(new Date()))}
          right={<View style={styles.headerActions}>
            <HideMoneyButton />
            <IconButton icon="calendar-export" mode="contained-tonal" testID="export-ics"
              accessibilityLabel={t('Exportar al calendario')} onPress={() => setIcsOpen(true)} />
            <IconButton icon="share-variant" mode="contained-tonal" testID="share-week"
              accessibilityLabel={t('Compartir los turnos de la semana')} onPress={shareWeek} />
          </View>}
        />

        <ClockReminder onDone={setSnack} />
        <View style={styles.hero} testID="month-hero">
          <Text style={styles.heroLabel} accessibilityRole="header">{monthYear(visibleMonth)}</Text>
          <View style={styles.heroRow}>
            <View style={[styles.heroStat, styles.heroStatHours]} accessible accessibilityLabel={`${t('Horas')}: ${num(monthTotals.hours)} h`}>
              <Text style={styles.heroValue}>{num(monthTotals.hours)}<Text style={styles.heroUnit}> h</Text></Text>
              <Text style={styles.heroCaption}>{t('Horas')}</Text>
            </View>
            <View style={styles.heroStat} accessible accessibilityLabel={`${t('Turnos')}: ${monthTotals.shifts}`}>
              <Text style={styles.heroValue}>{monthTotals.shifts}</Text>
              <Text style={styles.heroCaption}>{t('Turnos')}</Text>
            </View>
            <View style={[styles.heroStat, styles.heroStatWide]} accessible accessibilityLabel={`${t('Neto estimado')}: ${moneyNum(monthTotals.net)} €`}>
              <Text style={styles.heroValue}>{moneyNum(monthTotals.net)}<Text style={styles.heroUnit}> €</Text></Text>
              <Text style={styles.heroCaption}>{t('Neto estimado')}</Text>
            </View>
          </View>
          {monthTotals.planned > 0 && (
            <View style={styles.heroForecast} testID="month-forecast">
              <MaterialCommunityIcons name="calendar-clock" size={16} color={theme.dark ? theme.colors.onPrimaryContainer : '#E0E7FF'} />
              <Text style={styles.heroForecastText}>
                {t(monthTotals.planned === 1 ? 'Previsión: {net} € · {hours} h con 1 turno planificado' : 'Previsión: {net} € · {hours} h con {n} turnos planificados',
                  { net: moneyNum(monthTotals.forecastNet), hours: num(monthTotals.forecastHours), n: monthTotals.planned })}
              </Text>
            </View>
          )}
        </View>

        {pending.length > 0 && (
          <View style={styles.pendingCard} testID="pending-planned">
            <MaterialCommunityIcons name="calendar-check-outline" size={22} color={theme.colors.primary} />
            <View style={styles.balanceBody}>
              <Text style={styles.balanceTitle}>
                {pending.length === 1 ? t('Un turno planificado ya ha pasado') : t('{n} turnos planificados ya han pasado', { n: pending.length })}
              </Text>
              <Text style={styles.balanceMeta}>{t('Confírmalos si los trabajaste para que cuenten en la nómina.')}</Text>
            </View>
            <Button compact mode="contained-tonal" onPress={confirmPending}>{t('Confirmar')}</Button>
          </View>
        )}

        <View style={styles.calendarCard}>
          <Calendar
            key={`${theme.dark ? 'dark' : 'light'}-${getLanguage()}`}
            testID="calendar"
            firstDay={1}
            current={selectedDay}
            markingType="multi-dot"
            markedDates={marked}
            theme={calendarTheme}
            onDayPress={day => setSelectedDay(day.dateString)}
            onMonthChange={m => setVisibleMonth(startOfMonth(parseISO(m.dateString)))}
          />
          <View style={styles.legend}>
            {ABSENCE_KEYS.map(k => (
              <View key={k} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: ABSENCE_TYPES[k].color }]} />
                <Text style={styles.legendText}>{t(ABSENCE_TYPES[k].label)}</Text>
              </View>
            ))}
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, styles.legendPlanned]} />
              <Text style={styles.legendText}>{t('Planificado')}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: theme.colors.holiday }]} />
              <Text style={styles.legendText}>{t('Festivo')}</Text>
            </View>
          </View>
        </View>

        <TouchableRipple testID="vacation-balance" style={styles.balance} borderless
          accessibilityLabel={t('Ajustar días de vacaciones')}
          onPress={() => setVacationForm({ allowance: String(balance.allowance), mode: balance.mode })}>
          <View style={styles.balanceRow}>
            <MaterialCommunityIcons name="beach" size={22} color={ABSENCE_TYPES.vacation.color} />
            <View style={styles.balanceBody}>
              <Text style={styles.balanceTitle}>
                {balance.remaining >= 0
                  ? t('Te quedan {n} días de vacaciones', { n: balance.remaining })
                  : t('Te has pasado {n} días de vacaciones', { n: -balance.remaining })}
              </Text>
              <Text style={styles.balanceMeta}>
                {t(balance.mode === 'natural' ? '{year}: {used} de {total} días naturales usados' : '{year}: {used} de {total} días laborables usados',
                  { year: balance.year, used: balance.used, total: balance.allowance })}
              </Text>
            </View>
            <MaterialCommunityIcons name="pencil-outline" size={18} color={theme.colors.muted} />
          </View>
        </TouchableRipple>

        <View style={styles.dayHeader}>
          <Text style={styles.dayTitle}>
            {capitalize(dayLong(parseISO(selectedDay)))}
          </Text>
          {(dayShifts.length > 0 || dayPlanned.length > 0) && (
            <View style={styles.pill}><Text style={styles.pillText}>{num(totalDay)} h</Text></View>
          )}
        </View>

        {holiday && (
          <View style={styles.holiday}>
            <MaterialCommunityIcons name="party-popper" size={16} color={theme.colors.holiday} />
            <Text style={styles.holidayText} testID="holiday-label">{t('Festivo {kind}: {name}', { kind: t(holiday.kind), name: holiday.name })}</Text>
          </View>
        )}

        {absence && (
          <View style={styles.holiday} testID="absence-label">
            <MaterialCommunityIcons name={absence.icon} size={16} color={absence.color} />
            <Text style={[styles.holidayText, { color: absence.color }]}>{t(absence.label)}</Text>
          </View>
        )}

        {dayShifts.length === 0 && dayPlanned.length === 0 && (
          <Text style={styles.empty}>{t('No hay turnos este día.')}</Text>
        )}

        {dayShifts.map(shift => {
          const job = jobForShift(shift, jobs)
          return (
            <TouchableRipple key={shift.id} testID="shift-item" style={styles.shift} borderless
              onPress={() => openEdit(shift)} accessibilityLabel={t('Turno {shift}', { shift: shiftLabel(shift) })}>
              <View style={styles.shiftRow}>
                <View style={[styles.shiftBar, { backgroundColor: jobColor(jobs, job?.id) }]} />
                <View style={styles.shiftBody}>
                  <Text style={styles.shiftTime}>{shiftLabel(shift)}</Text>
                  <Text style={styles.shiftMeta}>
                    {job?.name || t('Sin perfil')} · {num(shiftHours(shift))} h
                    {shift.breakMinutes ? t(' · descanso {n} min', { n: shift.breakMinutes }) : ''}
                  </Text>
                  {!!shift.note && <Text style={styles.shiftNote} numberOfLines={2}>{shift.note}</Text>}
                </View>
                <IconButton icon="content-copy" size={20} iconColor={theme.colors.muted} accessibilityLabel={t('Copiar turno')} onPress={() => copyShift(shift)} />
                <IconButton icon="pencil-outline" size={20} iconColor={theme.colors.muted} accessibilityLabel={t('Editar turno')} onPress={() => openEdit(shift)} />
                <IconButton icon="trash-can-outline" size={20} iconColor={theme.colors.error} accessibilityLabel={t('Eliminar turno')} onPress={() => setToDelete({ shift })} />
              </View>
            </TouchableRipple>
          )
        })}

        {dayPlanned.map(shift => {
          const job = jobForShift(shift, jobs)
          return (
            <TouchableRipple key={shift.id} testID="planned-item" style={[styles.shift, styles.plannedShift]} borderless
              onPress={() => openEdit(shift, true)} accessibilityLabel={t('Turno planificado {shift}', { shift: shiftLabel(shift) })}>
              <View style={styles.shiftRow}>
                <View style={[styles.shiftBar, styles.plannedBar, { borderColor: jobColor(jobs, job?.id) }]} />
                <View style={styles.shiftBody}>
                  <Text style={styles.shiftTime}>{shiftLabel(shift)}</Text>
                  <Text style={styles.shiftMeta}>
                    {t('Planificado')} · {job?.name || t('Sin perfil')} · {num(shiftHours(shift))} h
                  </Text>
                  {!!shift.note && <Text style={styles.shiftNote} numberOfLines={2}>{shift.note}</Text>}
                </View>
                <IconButton icon="check-circle-outline" size={20} iconColor={theme.colors.success} accessibilityLabel={t('Confirmar turno trabajado')} onPress={() => confirmOne(shift)} />
                <IconButton icon="pencil-outline" size={20} iconColor={theme.colors.muted} accessibilityLabel={t('Editar turno planificado')} onPress={() => openEdit(shift, true)} />
                <IconButton icon="trash-can-outline" size={20} iconColor={theme.colors.error} accessibilityLabel={t('Eliminar turno planificado')} onPress={() => setToDelete({ shift, planned: true })} />
              </View>
            </TouchableRipple>
          )
        })}

        <Button mode="contained" icon="plus" onPress={openNew} style={styles.addBtn}
          contentStyle={styles.addBtnContent} labelStyle={styles.addBtnLabel}>
          {t('Añadir turno')}
        </Button>
        <Button mode="outlined" icon="calendar-remove-outline" onPress={openAbsence} style={styles.absenceBtn}>
          {absence ? t('Cambiar o quitar ausencia') : t('Marcar vacaciones, baja o día libre')}
        </Button>

        <Button mode="outlined" icon="calendar-sync" onPress={openRoster} style={styles.absenceBtn}>
          {t('Cuadrante rotativo desde este día')}
        </Button>

        <ShiftSwaps day={selectedDay} />
        <IcsExport visible={icsOpen} onDismiss={() => setIcsOpen(false)} month={visibleMonth} onDone={setSnack} />

        {copied && (
          <View style={styles.pasteRow}>
            <Button mode="outlined" icon="content-paste" onPress={pasteShift} style={styles.pasteBtn}>
              {t('Pegar {shift}', { shift: shiftLabel(copied) })}
            </Button>
            <IconButton icon="close" accessibilityLabel={t('Olvidar turno copiado')} onPress={() => setCopied(null)} />
          </View>
        )}

        {jobs.length === 0 && (
          <Button mode="text" onPress={() => navigation.navigate('Perfil')}>
            {t('Aún no tienes perfiles de trabajo: crea uno en Perfil')}
          </Button>
        )}
      </ScrollView>

      <Portal>
        {/* Formulario de turno */}
        <Dialog visible={!!form && !picker} onDismiss={() => setForm(null)}>
          <Dialog.Title>
            {form?.id ? (form.kind === 'planned' ? t('Editar turno planificado') : t('Editar turno')) : t('Nuevo turno')}
          </Dialog.Title>
          <Dialog.Content>
            {!form?.id && (
              <SegmentedButtons
                value={form?.kind || 'worked'}
                onValueChange={kind => setForm(f => ({ ...f, kind }))}
                buttons={[
                  { value: 'worked', label: t('Trabajado'), icon: 'check' },
                  { value: 'planned', label: t('Planificado'), icon: 'calendar-clock' }
                ]}
                style={styles.segmented}
              />
            )}
            {!form?.id && frequent.length > 0 && (
              <>
                <Text style={styles.fieldLabel}>{t('Frecuentes')}</Text>
                <View style={styles.chips}>
                  {frequent.map((f, i) => {
                    const name = jobs.find(j => j.id === f.jobId)?.name
                    const label = `${hmLabel(f.from)}–${hmLabel(f.to)}${name && jobs.length > 1 ? ` · ${name}` : ''}`
                    return (
                      <Chip key={i} icon="history" compact style={styles.chip}
                        accessibilityLabel={t('Frecuente: {label}', { label })}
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
                <Text style={styles.fieldLabel}>{t('Perfil de trabajo')}</Text>
                <View style={styles.chips}>
                  {jobs.map(job => (
                    <Chip
                      key={job.id}
                      icon={({ size }) => <MaterialCommunityIcons name="circle" size={size - 6} color={jobColor(jobs, job.id)} />}
                      selected={form?.jobId === job.id}
                      showSelectedOverlay
                      onPress={() => setForm(f => ({ ...f, jobId: job.id }))}
                      accessibilityLabel={`${t('Perfil')}: ${job.name || job.id}`}
                      style={styles.chip}
                    >
                      {job.name || `${t('Perfil')} ${job.id}`}
                    </Chip>
                  ))}
                </View>
              </>
            )}
            <Button mode="outlined" onPress={() => setPicker('from')} style={styles.timeBtn}>
              {t('Entrada: {time}', { time: hmLabel(form?.from) })}
            </Button>
            <Button mode="outlined" onPress={() => setPicker('to')} style={styles.timeBtn}>
              {t('Salida: {time}', { time: hmLabel(form?.to) })}
            </Button>
            {form?.from && form?.to &&
              (form.to.hours * 60 + form.to.minutes) < (form.from.hours * 60 + form.from.minutes) && (
              <HelperText type="info" visible>{t('La salida es al día siguiente.')}</HelperText>
            )}
            <TextInput
              mode="outlined"
              label={t('Descanso no retribuido (min)')}
              accessibilityLabel={t('Descanso en minutos')}
              keyboardType="number-pad"
              value={form?.breakMinutes || ''}
              onChangeText={t => setForm(f => ({ ...f, breakMinutes: t.replace(/[^0-9]/g, '').slice(0, 4) }))}
              style={styles.note}
            />
            <TextInput
              mode="outlined"
              label={t('Nota (opcional)')}
              accessibilityLabel={t('Nota del turno')}
              value={form?.note || ''}
              onChangeText={note => setForm(f => ({ ...f, note }))}
              maxLength={200}
              style={styles.note}
            />
            {!!formError && <HelperText type="error" visible>{formError}</HelperText>}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setForm(null)}>{t('Cancelar')}</Button>
            <Button onPress={saveForm}>{t('Guardar')}</Button>
          </Dialog.Actions>
        </Dialog>

        {/* Vacaciones, baja o día libre */}
        <Dialog visible={!!absenceForm} onDismiss={() => setAbsenceForm(null)}>
          <Dialog.Title>{t('Marcar ausencia')}</Dialog.Title>
          <Dialog.Content>
            <View style={styles.chips}>
              {ABSENCE_KEYS.map(k => (
                <Chip key={k} style={styles.chip} showSelectedOverlay
                  selected={absenceForm?.type === k}
                  icon={({ size }) => <MaterialCommunityIcons name={ABSENCE_TYPES[k].icon} size={size} color={ABSENCE_TYPES[k].color} />}
                  accessibilityLabel={t(ABSENCE_TYPES[k].label)}
                  onPress={() => setAbsenceForm(f => ({ ...f, type: k }))}>
                  {t(ABSENCE_TYPES[k].label)}
                </Chip>
              ))}
            </View>
            <Text style={styles.fieldLabel}>
              {absenceForm && t('Desde el {day}', { day: dayLong(parseISO(selectedDay)) })}
            </Text>
            <View style={styles.stepper}>
              <IconButton icon="minus" mode="outlined" accessibilityLabel={t('Un día menos')} onPress={() => moveAbsenceEnd(-1)} />
              <Text style={styles.stepperText} testID="absence-end">
                {absenceForm && t('hasta el {day}', { day: dayShort(parseISO(absenceForm.to)) })}
              </Text>
              <IconButton icon="plus" mode="outlined" accessibilityLabel={t('Un día más')} onPress={() => moveAbsenceEnd(1)} />
            </View>
            <HelperText type="info" visible>
              {absenceSpan === 1 ? t('1 día') : t('{n} días', { n: absenceSpan })}
              {absenceForm?.type === 'vacation' && vacationConfig(settings).mode === 'working'
                ? t(' · {n} laborables descontados del saldo', { n: vacationCount }) : ''}
            </HelperText>
          </Dialog.Content>
          <Dialog.Actions>
            {!!absences[selectedDay] && <Button textColor={theme.colors.error} onPress={removeAbsence}>{t('Quitar')}</Button>}
            <Button onPress={() => setAbsenceForm(null)}>{t('Cancelar')}</Button>
            <Button onPress={saveAbsence}>{t('Guardar')}</Button>
          </Dialog.Actions>
        </Dialog>

        {/* Cuadrante rotativo */}
        <Dialog visible={!!roster && !rosterPicker} onDismiss={() => setRoster(null)} style={styles.rosterDialog}>
          <Dialog.Title>{t('Cuadrante rotativo')}</Dialog.Title>
          <Dialog.ScrollArea style={styles.rosterScroll}>
            <ScrollView contentContainerStyle={styles.rosterContent}>
              <Text style={styles.fieldLabel}>{t('Rotaciones habituales')}</Text>
              <View style={styles.chips}>
                {PRESETS.map(p => (
                  <Chip key={p.id} compact style={styles.chip} accessibilityLabel={`${t('Rotación')} ${letters(p.pattern)}`}
                    selected={roster?.pattern.join('') === p.pattern} showSelectedOverlay
                    onPress={() => setRoster(r => ({ ...r, pattern: p.pattern.split('') }))}>
                    {letters(p.pattern)}
                  </Chip>
                ))}
              </View>

              <Text style={styles.fieldLabel}>{t('Tu rotación (toca los turnos en orden)')}</Text>
              <View style={styles.sequence} testID="roster-sequence">
                {(roster?.pattern || []).map((k, i) => (
                  <View key={i} style={[styles.seqCell, { backgroundColor: TYPE_COLORS[k] }]}>
                    <Text style={styles.seqText}>{letters(k)}</Text>
                  </View>
                ))}
                {!roster?.pattern.length && <Text style={styles.empty}>{t('Vacía')}</Text>}
              </View>
              <View style={styles.seqActions}>
                <Button compact icon="backspace-outline" disabled={!roster?.pattern.length}
                  onPress={() => setRoster(r => ({ ...r, pattern: r.pattern.slice(0, -1) }))}>{t('Borrar último')}</Button>
                <Button compact icon="close" disabled={!roster?.pattern.length}
                  onPress={() => setRoster(r => ({ ...r, pattern: [] }))}>{t('Vaciar')}</Button>
              </View>

              {[...TYPE_KEYS, FREE].map(k => (
                <View key={k} style={styles.typeRow}>
                  <View style={[styles.seqCell, { backgroundColor: TYPE_COLORS[k] }]}><Text style={styles.seqText}>{letters(k)}</Text></View>
                  <Text style={styles.typeName}>{ROSTER_NAMES[k]}</Text>
                  {k !== FREE ? (
                    <>
                      <Button compact mode="text" accessibilityLabel={t('Entrada de {name}', { name: ROSTER_NAMES[k] })}
                        onPress={() => setRosterPicker({ key: k, field: 'from' })}>{hmLabel(roster?.types[k].from)}</Button>
                      <Text style={styles.typeDash}>–</Text>
                      <Button compact mode="text" accessibilityLabel={t('Salida de {name}', { name: ROSTER_NAMES[k] })}
                        onPress={() => setRosterPicker({ key: k, field: 'to' })}>{hmLabel(roster?.types[k].to)}</Button>
                    </>
                  ) : null}
                  <View style={styles.flex1} />
                  <IconButton icon="plus-circle" size={22} iconColor={theme.colors.primary}
                    accessibilityLabel={t('Añadir {name}', { name: ROSTER_NAMES[k] })}
                    onPress={() => setRoster(r => ({ ...r, pattern: addToPattern(r.pattern, k) }))} />
                </View>
              ))}

              {jobs.length > 1 && (
                <>
                  <Text style={[styles.fieldLabel, styles.mt]}>{t('Perfil de trabajo')}</Text>
                  <View style={styles.chips}>
                    {jobs.map(job => (
                      <Chip key={job.id} compact style={styles.chip} showSelectedOverlay selected={roster?.jobId === job.id}
                        icon={({ size }) => <MaterialCommunityIcons name="circle" size={size - 6} color={jobColor(jobs, job.id)} />}
                        onPress={() => setRoster(r => ({ ...r, jobId: job.id }))}>
                        {job.name || `${t('Perfil')} ${job.id}`}
                      </Chip>
                    ))}
                  </View>
                </>
              )}

              <Text style={[styles.fieldLabel, styles.mt]}>
                {t('Desde el {day}', { day: dayLong(parseISO(selectedDay)) })}
              </Text>
              <View style={styles.stepper}>
                <IconButton icon="minus" mode="outlined" accessibilityLabel={t('Una semana menos')}
                  onPress={() => setRoster(r => ({ ...r, weeks: clampWeeks(r.weeks - 1) }))} />
                <Text style={styles.stepperText} testID="roster-weeks">
                  {roster?.weeks === 1 ? t('durante 1 semana') : t('durante {n} semanas', { n: roster?.weeks })}
                </Text>
                <IconButton icon="plus" mode="outlined" accessibilityLabel={t('Una semana más')}
                  onPress={() => setRoster(r => ({ ...r, weeks: clampWeeks(r.weeks + 1) }))} />
              </View>
              <HelperText type="info" visible>
                {t('Se crearán {n} turnos planificados. Los días de vacaciones o baja y los que ya tienen turno se respetan.', { n: rosterShifts.length })}
              </HelperText>
              {plannedFromHere > 0 && (
                <Button compact mode="text" textColor={theme.colors.error} icon="calendar-remove" onPress={clearPlannedFrom}>
                  {t('Borrar {n} planificados desde este día', { n: plannedFromHere })}
                </Button>
              )}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setRoster(null)}>{t('Cancelar')}</Button>
            <Button disabled={!rosterShifts.length} onPress={applyRoster}>{t('Aplicar')}</Button>
          </Dialog.Actions>
        </Dialog>

        {/* Días de vacaciones al año */}
        <Dialog visible={!!vacationForm} onDismiss={() => setVacationForm(null)}>
          <Dialog.Title>{t('Vacaciones al año')}</Dialog.Title>
          <Dialog.Content>
            <SegmentedButtons
              value={vacationForm?.mode || 'working'}
              onValueChange={mode => setVacationForm(f => ({
                ...f, mode,
                allowance: f.allowance === '22' && mode === 'natural' ? '30' : f.allowance === '30' && mode === 'working' ? '22' : f.allowance
              }))}
              buttons={[{ value: 'working', label: t('Laborables') }, { value: 'natural', label: t('Naturales') }]}
              style={styles.segmented}
            />
            <TextInput
              mode="outlined"
              label={t('Días de vacaciones al año')}
              accessibilityLabel={t('Días de vacaciones al año')}
              keyboardType="number-pad"
              value={vacationForm?.allowance || ''}
              onChangeText={t => setVacationForm(f => ({ ...f, allowance: t.replace(/[^0-9]/g, '').slice(0, 3) }))}
            />
            <HelperText type="info" visible>
              {vacationForm?.mode === 'natural'
                ? t('Cuentan todos los días marcados (lo habitual son 30 al año).')
                : t('No cuentan sábados, domingos ni festivos (lo habitual son 22 al año).')}
            </HelperText>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setVacationForm(null)}>{t('Cancelar')}</Button>
            <Button onPress={() => {
              setVacationConfig({ allowance: Number(vacationForm.allowance) || 0, mode: vacationForm.mode })
              setVacationForm(null)
            }}>{t('Guardar')}</Button>
          </Dialog.Actions>
        </Dialog>

        {/* Confirmación de borrado */}
        <Dialog visible={!!toDelete} onDismiss={() => setToDelete(null)}>
          <Dialog.Title>{t('Eliminar turno')}</Dialog.Title>
          <Dialog.Content>
            <Text>{toDelete && t(toDelete.planned ? '¿Eliminar el turno planificado {shift}?' : '¿Eliminar el turno {shift}?', { shift: shiftLabel(toDelete.shift) })}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setToDelete(null)}>{t('Cancelar')}</Button>
            <Button textColor={theme.colors.error} onPress={confirmDelete}>{t('Eliminar')}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <TimePickerSheet
        visible={!!picker}
        label={picker === 'from' ? t('Hora de entrada') : t('Hora de salida')}
        hours={form?.[picker]?.hours ?? (picker === 'to' && form?.from ? (form.from.hours + 8) % 24 : new Date().getHours())}
        minutes={form?.[picker]?.minutes ?? (picker === 'to' && form?.from ? form.from.minutes : 0)}
        onDismiss={() => setPicker(null)}
        onConfirm={time => {
          setForm(f => ({ ...f, [picker]: time }))
          setFormError('')
          setPicker(null)
        }}
      />

      <TimePickerSheet
        visible={!!rosterPicker}
        label={rosterPicker ? `${ROSTER_NAMES[rosterPicker.key]}: ${rosterPicker.field === 'from' ? t('entrada') : t('salida')}` : ''}
        hours={roster && rosterPicker ? roster.types[rosterPicker.key][rosterPicker.field].hours : 0}
        minutes={roster && rosterPicker ? roster.types[rosterPicker.key][rosterPicker.field].minutes : 0}
        onDismiss={() => setRosterPicker(null)}
        onConfirm={time => {
          const { key, field } = rosterPicker
          setRoster(r => ({ ...r, types: { ...r.types, [key]: { ...r.types[key], [field]: time } } }))
          setRosterPicker(null)
        }}
      />

      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={snack.length > 40 ? 6000 : 2000}>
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
  heroForecast: { flexDirection: 'row', alignItems: 'center', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: t.dark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.25)' },
  heroForecastText: { fontFamily: font.medium, fontSize: 13, color: t.dark ? t.colors.onPrimaryContainer : '#FFFFFF', marginLeft: 6, flexShrink: 1 },
  pendingCard:  { ...cardStyle(t), flexDirection: 'row', alignItems: 'center', padding: 14, marginBottom: 12 },

  calendarCard: { ...cardStyle(t), padding: 6, overflow: 'hidden', marginBottom: 12 },
  legend:       { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', paddingHorizontal: 8, paddingBottom: 8 },
  legendItem:   { flexDirection: 'row', alignItems: 'center', marginHorizontal: 6, marginTop: 4 },
  legendDot:    { width: 8, height: 8, borderRadius: 4, marginRight: 5 },
  legendPlanned:{ backgroundColor: 'transparent', borderWidth: 1.5, borderColor: t.colors.primary, borderStyle: 'dashed' },
  legendText:   { fontFamily: font.regular, fontSize: 12, color: t.colors.muted },

  balance:      { ...cardStyle(t), marginBottom: 20 },
  balanceRow:   { flexDirection: 'row', alignItems: 'center', padding: 14 },
  balanceBody:  { flex: 1, marginLeft: 12 },
  balanceTitle: { fontFamily: font.semibold, fontSize: 15, color: t.colors.onSurface },
  balanceMeta:  { fontFamily: font.regular, fontSize: 13, color: t.colors.muted, marginTop: 2 },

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
  plannedShift: { borderStyle: 'dashed', borderWidth: 1.5, borderColor: t.colors.outline, backgroundColor: t.dark ? t.colors.background : t.colors.surface, shadowOpacity: 0, elevation: 0 },
  plannedBar:   { backgroundColor: 'transparent', borderWidth: 2, borderStyle: 'dashed' },
  shiftNote:    { fontFamily: font.regular, fontSize: 13, color: t.colors.onSurfaceVariant, marginTop: 4, fontStyle: 'italic' },

  addBtn:       { marginTop: 6, borderRadius: 14 },
  addBtnContent:{ height: 50 },
  addBtnLabel:  { fontFamily: font.semibold, fontSize: 15 },
  absenceBtn:   { marginTop: 8, borderRadius: 14 },
  segmented:    { marginBottom: 14 },
  rosterDialog: { maxHeight: '88%' },
  rosterScroll: { paddingHorizontal: 0 },
  rosterContent:{ paddingHorizontal: 24, paddingTop: 8 },
  sequence:     { flexDirection: 'row', flexWrap: 'wrap', minHeight: 30 },
  seqCell:      { width: 26, height: 26, borderRadius: 7, alignItems: 'center', justifyContent: 'center', marginRight: 4, marginBottom: 4 },
  seqText:      { fontFamily: font.bold, fontSize: 12, color: '#FFFFFF' },
  seqActions:   { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 4 },
  typeRow:      { flexDirection: 'row', alignItems: 'center' },
  typeName:     { fontFamily: font.medium, color: t.colors.onSurface, width: 64, marginLeft: 6 },
  typeDash:     { color: t.colors.muted },
  flex1:        { flex: 1 },
  mt:           { marginTop: 8 },
  stepper:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepperText:  { fontFamily: font.semibold, fontSize: 15, color: t.colors.onSurface, flex: 1, textAlign: 'center' },
  pasteRow:     { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  pasteBtn:     { flex: 1, borderRadius: 14 },
  fieldLabel:   { marginBottom: 8, fontFamily: font.medium },
  chips:        { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 },
  chip:         { marginRight: 8, marginBottom: 8 },
  timeBtn:      { marginBottom: 8 },
  note:         { marginTop: 4 },
  headerActions: { flexDirection: 'row', alignItems: 'center' }
}))
