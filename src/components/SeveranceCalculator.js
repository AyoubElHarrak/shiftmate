// src/components/SeveranceCalculator.js
//
// Perfil → «Finiquito e indemnización»: cuánto te corresponde si te vas o
// te despiden. Ver src/utils/severance.js.

import React, { useContext, useEffect, useMemo, useState } from 'react'
import { View, ScrollView } from 'react-native'
import { Dialog, Portal, Button, Text, TextInput, Chip, Switch, Divider } from 'react-native-paper'
import { format } from 'date-fns'
import { AppContext } from '../context/AppContext'
import { calcSeverance, parseDay } from '../utils/severance'
import { annualGrossEstimate } from '../utils/irpf'
import { extraPayConfig } from '../utils/payroll'
import { vacationBalance } from '../utils/absences'
import { useT, eur, dec } from '../i18n'
import { font, makeStyles } from '../theme'

const decimal = value => {
  const val = value.replace(',', '.')
  return /^\d*\.?\d{0,2}$/.test(val) ? val : val.slice(0, -1)
}
const dayText = v => v.replace(/[^0-9/]/g, '').slice(0, 10)
const toText = d => format(d, 'dd/MM/yyyy')

export default function SeveranceCalculator({ visible, onDismiss, job }) {
  const styles = useStyles()
  const t = useT()
  const { entries = [], rawJobs = [], holidays = [], absences = {}, settings = {}, setJobStartDate } = useContext(AppContext)
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [reason, setReason] = useState('voluntaria')
  const [gross, setGross] = useState('')
  const [monthDays, setMonthDays] = useState(true)

  useEffect(() => {
    if (!visible || !job) return
    const est = annualGrossEstimate(entries, job, rawJobs, holidays)
    const saved = settings.jobStartDates?.[job.id]
    setStart(saved ? toText(new Date(saved)) : '')
    setEnd(toText(new Date()))
    setGross(est.amount ? String(Math.round(est.amount)) : '')
    setReason('voluntaria')
    setMonthDays(true)
  }, [visible, job?.id])

  const startDate = parseDay(start)
  const endDate = parseDay(end)
  const result = useMemo(() => {
    if (!job || !startDate || !endDate) return null
    const vac = vacationBalance(absences, endDate.getFullYear(), settings, holidays)
    return calcSeverance({
      start: startDate, end: endDate, reason, annualGross: gross,
      extraPays: extraPayConfig(job), vacation: { allowance: vac.allowance, mode: vac.mode, used: vac.used },
      includeMonthDays: monthDays
    })
  }, [job, start, end, reason, gross, monthDays, absences, settings, holidays])

  const close = () => {
    // La fecha de alta se recuerda (en los ajustes, para no tocar el
    // formulario del perfil que puede estar a medio editar)
    if (job && startDate && settings.jobStartDates?.[job.id] !== startDate.toISOString()) setJobStartDate(job.id, startDate.toISOString())
    onDismiss()
  }

  const reasons = [
    { value: 'voluntaria', label: t('Me voy yo') },
    { value: 'temporal', label: t('Fin de contrato temporal') },
    { value: 'objetivo', label: t('Despido objetivo') },
    { value: 'improcedente', label: t('Despido improcedente') },
    { value: 'disciplinario', label: t('Despido disciplinario') }
  ]
  const reasonHint = {
    voluntaria: t('Al irte por tu cuenta no hay indemnización. Avisa con el preaviso de tu convenio (normalmente 15 días) o te lo pueden descontar.'),
    temporal: t('12 días de salario por año trabajado.'),
    objetivo: t('Causas económicas, técnicas, organizativas o de producción: 20 días por año, con un máximo de 12 mensualidades.'),
    improcedente: t('33 días por año (45 por lo trabajado antes del 12/02/2012), con un máximo de 24 mensualidades.'),
    disciplinario: t('Si el despido disciplinario es procedente no hay indemnización. Si un juez lo declara improcedente, se paga como improcedente.')
  }[reason]

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={close} style={styles.dialog} testID="severance-calculator">
        <Dialog.Title>{t('Finiquito e indemnización')}</Dialog.Title>
        <Dialog.ScrollArea style={styles.scrollArea}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.row}>
              <TextInput mode="outlined" label={t('Fecha de alta')} accessibilityLabel={t('Fecha de alta')} placeholder="dd/mm/aaaa"
                value={start} onChangeText={v => setStart(dayText(v))} style={[styles.input, styles.half]} error={!!start && !startDate} />
              <TextInput mode="outlined" label={t('Último día')} accessibilityLabel={t('Último día de trabajo')} placeholder="dd/mm/aaaa"
                value={end} onChangeText={v => setEnd(dayText(v))} style={[styles.input, styles.half]} error={!!end && !endDate} />
            </View>
            <TextInput mode="outlined" label={t('Bruto anual con pagas extra (€)')} accessibilityLabel={t('Bruto anual con pagas extra')}
              keyboardType="numeric" value={gross} onChangeText={v => setGross(decimal(v))} style={styles.input} />

            <Text style={styles.label}>{t('¿Por qué termina?')}</Text>
            <View style={styles.chips}>
              {reasons.map(r => (
                <Chip key={r.value} selected={reason === r.value} showSelectedOverlay onPress={() => setReason(r.value)} style={styles.chip}>
                  {r.label}
                </Chip>
              ))}
            </View>
            <Text style={styles.hint}>{reasonHint}</Text>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>{t('Incluir los días de este mes (si aún no te los han pagado)')}</Text>
              <Switch value={monthDays} onValueChange={setMonthDays} accessibilityLabel={t('Incluir los días de este mes')} />
            </View>

            {!startDate ? (
              <Text style={styles.hint}>{t('Pon tu fecha de alta en la empresa (dd/mm/aaaa) para calcularlo.')}</Text>
            ) : result && (
              <View style={styles.result} testID="severance-result">
                <Text style={styles.resultLabel}>{t('Te corresponde (bruto)')}</Text>
                <Text style={styles.resultValue}>{eur(result.total)}</Text>
                <Divider style={styles.divider} />
                <Text style={styles.strong}>{t('Finiquito: {n}', { n: eur(result.finiquito) })}</Text>
                {result.monthDays > 0 && <Text style={styles.line}>{t('Salario de {n} días de este mes: {amount}', { n: result.monthDays, amount: eur(result.salaryDays) })}</Text>}
                <Text style={styles.line}>{t('Vacaciones sin disfrutar ({n} días): {amount}', { n: dec(result.vacationDays, 1), amount: eur(result.vacationPay) })}</Text>
                {result.extraPay > 0 && <Text style={styles.line}>{t('Parte generada de la paga extra: {amount}', { amount: eur(result.extraPay) })}</Text>}
                <Text style={[styles.strong, styles.gap]}>{t('Indemnización: {n}', { n: eur(result.indemnizacion) })}</Text>
                {result.indemnizacion > 0 && (
                  <Text style={styles.line}>{t('{days} días de salario ({daily}/día) por {months} meses trabajados', { days: dec(result.severanceDays, 1), daily: eur(result.daily), months: result.months })}</Text>
                )}
              </View>
            )}
            <Text style={styles.hint}>{t('Es una estimación en bruto. El finiquito tributa como la nómina; la indemnización legal por despido no paga IRPF. Revisa tu convenio y, si no estás de acuerdo, firma «no conforme».')}</Text>
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          <Button onPress={close}>{t('Cerrar')}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  )
}

const useStyles = makeStyles(th => ({
  dialog:      { maxHeight: '90%' },
  scrollArea:  { paddingHorizontal: 0 },
  content:     { paddingHorizontal: 20, paddingVertical: 12 },
  row:         { flexDirection: 'row', gap: 8 },
  half:        { flex: 1 },
  input:       { marginBottom: 8, backgroundColor: th.colors.surface },
  label:       { fontFamily: font.medium, fontSize: 14, color: th.colors.onSurface, marginTop: 4, marginBottom: 6 },
  chips:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip:        { borderRadius: 10 },
  hint:        { fontFamily: font.regular, color: th.colors.muted, fontSize: 13, marginBottom: 8 },
  switchRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  switchLabel: { flex: 1, fontFamily: font.regular, color: th.colors.onSurface, marginRight: 8 },
  result:      { backgroundColor: th.colors.surfaceVariant, borderRadius: 12, padding: 12, marginBottom: 8 },
  resultLabel: { fontFamily: font.medium, fontSize: 13, color: th.colors.muted },
  resultValue: { fontFamily: font.bold, fontSize: 26, color: th.colors.primary, fontVariant: ['tabular-nums'] },
  divider:     { marginVertical: 8 },
  strong:      { fontFamily: font.semibold, color: th.colors.onSurface },
  gap:         { marginTop: 8 },
  line:        { fontFamily: font.regular, color: th.colors.onSurfaceVariant, fontSize: 13, marginTop: 2 }
}))
