// src/components/PayrollSimulator.js
//
// Simulador de nómina (Resumen → Mes → «Simular»): turnos de más y subidas
// de sueldo, con el neto del mes al momento. Ver src/utils/simulator.js.

import React, { useEffect, useMemo, useState } from 'react'
import { View, ScrollView } from 'react-native'
import { Dialog, Portal, Button, Text, TextInput, SegmentedButtons, Chip, IconButton, Switch } from 'react-native-paper'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { simulatePayroll } from '../utils/simulator'
import { jobForShift } from '../utils/shifts'
import { useT, money, hrs } from '../i18n'
import { font, jobColor, makeStyles } from '../theme'

const decimal = value => {
  const val = value.replace(',', '.')
  return /^\d*\.?\d{0,2}$/.test(val) ? val : val.slice(0, -1)
}

/**
 * @param {boolean} visible
 * @param {Array} entries  turnos del mes (de todos los perfiles)
 * @param {Array} jobs
 * @param {string[]} holidays
 * @param {Date} monthStart
 * @param {string|null} jobId  perfil elegido en el filtro (o null = todos)
 */
export default function PayrollSimulator({ visible, onDismiss, entries = [], jobs = [], holidays = [], monthStart, jobId = null }) {
  const styles = useStyles()
  const t = useT()
  const [selJob, setSelJob] = useState(jobId || jobs[0]?.id)
  const [shifts, setShifts] = useState(0)
  const [hours, setHours] = useState('8')
  const [kind, setKind] = useState('day')
  const [holiday, setHoliday] = useState(false)
  const [raise, setRaise] = useState('')

  useEffect(() => {
    if (!visible) return
    setSelJob(jobId || jobs[0]?.id)
    setShifts(0); setHours('8'); setKind('day'); setHoliday(false); setRaise('')
  }, [visible, jobId])

  const job = jobs.find(j => j.id === selJob) || jobs[0]
  const result = useMemo(() => {
    if (!job) return null
    const mine = entries.filter(e => jobForShift(e, jobs)?.id === job.id)
    return simulatePayroll(mine, job, holidays,
      { extraShifts: shifts, shiftHours: hours, night: kind === 'night', holiday, raisePct: raise },
      { includeMonthly: true, month: monthStart })
  }, [job, entries, jobs, holidays, shifts, hours, kind, holiday, raise, monthStart])

  const changed = result && (result.diff.net !== 0 || result.diff.gross !== 0 || result.diff.hours !== 0)

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog} testID="payroll-simulator">
        <Dialog.Title>{t('Simulador de nómina')}</Dialog.Title>
        <Dialog.ScrollArea style={styles.scrollArea}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {!job ? (
              <Text style={styles.hint}>{t('Crea un perfil en la pestaña Perfil para calcular importes.')}</Text>
            ) : (
              <>
                <Text style={styles.hint}>{t('¿Y si…? Cambia lo que quieras y mira cómo queda el neto de este mes.')}</Text>
                {jobs.length > 1 && (
                  <View style={styles.chips}>
                    {jobs.map(j => (
                      <Chip key={j.id} selected={j.id === job.id} showSelectedOverlay onPress={() => setSelJob(j.id)} style={styles.chip}
                        icon={({ size }) => <MaterialCommunityIcons name="circle" size={size - 6} color={jobColor(jobs, j.id)} />}>
                        {j.name || j.id}
                      </Chip>
                    ))}
                  </View>
                )}

                <Text style={styles.label}>{t('Turnos de más')}</Text>
                <View style={styles.stepper}>
                  <IconButton icon="minus" mode="outlined" accessibilityLabel={t('Un turno menos')}
                    disabled={shifts <= 0} onPress={() => setShifts(n => Math.max(0, n - 1))} />
                  <Text style={styles.stepValue} accessibilityLiveRegion="polite" testID="sim-shifts">{shifts}</Text>
                  <IconButton icon="plus" mode="outlined" accessibilityLabel={t('Un turno más')}
                    onPress={() => setShifts(n => Math.min(31, n + 1))} />
                  <TextInput mode="outlined" dense label={t('Horas cada uno')} accessibilityLabel={t('Horas de cada turno')}
                    keyboardType="numeric" value={hours} onChangeText={v => setHours(decimal(v))} style={styles.hoursInput} />
                </View>
                <SegmentedButtons
                  value={kind}
                  onValueChange={setKind}
                  buttons={[
                    { value: 'day', label: t('De día'), icon: 'white-balance-sunny' },
                    { value: 'night', label: t('De noche'), icon: 'weather-night' }
                  ]}
                  style={styles.segmented}
                />
                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>{t('En festivo')}</Text>
                  <Switch value={holiday} onValueChange={setHoliday} accessibilityLabel={t('Turnos en festivo')} />
                </View>

                <TextInput mode="outlined" label={t('Subida de sueldo (%)')} accessibilityLabel={t('Subida de sueldo en porcentaje')}
                  keyboardType="numeric" value={raise} onChangeText={v => setRaise(decimal(v))} style={styles.input} />
                <View style={styles.quick}>
                  {['2', '3', '5', '10'].map(p => (
                    <Chip key={p} compact selected={raise === p} onPress={() => setRaise(raise === p ? '' : p)} style={styles.chip}>{`+${p} %`}</Chip>
                  ))}
                </View>

                {result && (
                  <View style={styles.result} testID="sim-result">
                    <Text style={styles.resultLabel}>{t('Neto del mes')}</Text>
                    <Text style={styles.resultValue}>{money(result.after.net)}</Text>
                    <Text style={[styles.diff, result.diff.net >= 0 ? styles.up : styles.down]} testID="sim-diff">
                      {!changed ? t('Igual que ahora')
                        : t(result.diff.net >= 0 ? '{n} más que ahora ({now})' : '{n} menos que ahora ({now})',
                          { n: money(Math.abs(result.diff.net)), now: money(result.before.net) })}
                    </Text>
                    <Text style={styles.hint}>
                      {t('Bruto {gross} · {hours}', { gross: money(result.after.gross), hours: hrs(result.after.hours) })}
                    </Text>
                  </View>
                )}
                <Text style={styles.hint}>{t('Usa el sueldo, los pluses y los % de deducciones del perfil. La subida se aplica al sueldo, los pluses y las pagas extra.')}</Text>
              </>
            )}
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          <Button onPress={onDismiss}>{t('Cerrar')}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  )
}

const useStyles = makeStyles(th => ({
  dialog:      { maxHeight: '90%' },
  scrollArea:  { paddingHorizontal: 0 },
  content:     { paddingHorizontal: 20, paddingVertical: 12 },
  chips:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  quick:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip:        { borderRadius: 10 },
  label:       { fontFamily: font.medium, fontSize: 14, color: th.colors.onSurface, marginTop: 4 },
  stepper:     { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  stepValue:   { fontFamily: font.semibold, fontSize: 20, minWidth: 32, textAlign: 'center', color: th.colors.onSurface, fontVariant: ['tabular-nums'] },
  hoursInput:  { flex: 1, marginLeft: 8, backgroundColor: th.colors.surface },
  segmented:   { marginBottom: 8 },
  switchRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  switchLabel: { fontFamily: font.regular, color: th.colors.onSurface },
  input:       { marginBottom: 8, backgroundColor: th.colors.surface },
  hint:        { fontFamily: font.regular, color: th.colors.muted, fontSize: 13, marginBottom: 8 },
  result:      { backgroundColor: th.colors.surfaceVariant, borderRadius: 12, padding: 12, marginBottom: 8 },
  resultLabel: { fontFamily: font.medium, fontSize: 13, color: th.colors.muted },
  resultValue: { fontFamily: font.bold, fontSize: 26, color: th.colors.primary, fontVariant: ['tabular-nums'] },
  diff:        { fontFamily: font.semibold, fontSize: 14, marginBottom: 4 },
  up:          { color: th.colors.success },
  down:        { color: th.colors.error }
}))
