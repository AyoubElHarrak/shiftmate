// src/screens/ProfileScreen.js
//
// Pestaña «Perfil»: perfiles de trabajo con su sueldo, pluses y deducciones.

import React, { useContext, useEffect, useState } from 'react'
import { View, ScrollView, Linking } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  TextInput,
  Button,
  Text,
  RadioButton,
  IconButton,
  Divider,
  Dialog,
  Portal,
  Snackbar,
  useTheme
} from 'react-native-paper'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { Formik, FieldArray } from 'formik'
import { useNavigation, useRoute } from '@react-navigation/native'
import { applyAutoIrpf } from '../utils/irpf'
import * as Yup from 'yup'
import { AppContext } from '../context/AppContext'
import { jobForShift } from '../utils/shifts'
import { EXTRA_PAY_MONTHS } from '../utils/payroll'
import { useT, fmt, eur, dec } from '../i18n'
import { SegmentedButtons } from 'react-native-paper'
import ScreenHeader from '../components/ScreenHeader'
import ConvenioList, { statusLabel } from '../components/ConvenioList'
import { findConvenio, jobFromConvenio } from '../data/convenios'
import ExpenseCalculator from '../components/ExpenseCalculator'
import SeveranceCalculator from '../components/SeveranceCalculator'
import { addExpenseToConcepts, workDaysPerMonth } from '../utils/expenses'
import { font, cardStyle, jobColor, makeStyles } from '../theme'

// Normaliza decimales: acepta coma o punto, hasta 2 decimales
const normalizeDecimal = value => {
  const val = value.replace(',', '.')
  const match = val.match(/^\d*\.?\d{0,2}$/)
  return match ? val : val.slice(0, -1)
}

const FIELD_LABELS = {
  hourlyRate:              'Salario base (€/h)',
  extraNightRate:          'Plus nocturnidad (€/h)',
  extraHolidayRate:        'Plus festivos (€/h)',
  contractHours:           'Jornada de contrato (h/semana)',
  weeklyHoursLimit:        'Jornada semanal (h) para horas extra',
  overtimeRate:            'Plus horas extra (€/h)',
  irpfReduction:           'Retención IRPF (%)',
  socialSecurityReduction: 'Seguridad Social (%)'
}

const monthName = m => fmt(new Date(2000, m - 1, 1), 'LLLL')

// Validación
const JobSchema = Yup.object().shape({
  name:       Yup.string().min(1, 'Debe tener al menos 1 carácter').notRequired(),
  hourlyRate: Yup.number().min(0, 'No negativo').notRequired(),
  extraNightRate:         Yup.number().min(0, 'No negativo').notRequired(),
  extraHolidayRate:       Yup.number().min(0, 'No negativo').notRequired(),
  contractHours:          Yup.number().min(0, 'No negativo').max(168, 'Máximo 168 h').notRequired(),
  weeklyHoursLimit:       Yup.number().min(0, 'No negativo').max(168, 'Máximo 168 h').notRequired(),
  overtimeRate:           Yup.number().min(0, 'No negativo').notRequired(),
  extraPayAmount:         Yup.number().min(0, 'No negativo').notRequired(),
  irpfReduction:          Yup.number().min(0, 'No negativo').max(100, 'Hasta 100%').notRequired(),
  socialSecurityReduction:Yup.number().min(0, 'No negativo').max(100, 'Hasta 100%').notRequired(),
  earningsExtras:  Yup.array().of(
    Yup.object().shape({
      description: Yup.string().required('Requerido'),
      amount:      Yup.number().min(0, 'No negativo').required('Requerido')
    })
  ).notRequired(),
  deductionExtras: Yup.array().of(
    Yup.object().shape({
      description: Yup.string().required('Requerido'),
      amount:      Yup.number().min(0, 'No negativo').required('Requerido')
    })
  ).notRequired(),
  otherConcepts:  Yup.array().of(
    Yup.object().shape({
      description: Yup.string().required('Requerido'),
      amount:      Yup.number().min(0, 'No negativo').required('Requerido')
    })
  ).notRequired(),
})

export default function ProfileScreen() {
  const insets = useSafeAreaInsets()
  const theme  = useTheme()
  const styles = useStyles()
  const t = useT()
  const { rawJobs: jobs = [], entries = [], holidays = [], settings = {}, addJob, updateJob, deleteJob } = useContext(AppContext)
  const navigation = useNavigation()
  const [editingId, setEditingId] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [snack, setSnack] = useState('')
  const [pickConvenio, setPickConvenio] = useState(false)
  const [calculator, setCalculator] = useState(false)
  const [severance, setSeverance] = useState(false)
  const currentJob = jobs.find(j => j.id === editingId)

  // Una guía de «¿Qué cosas puedo hacer?» puede pedir abrir algo de aquí.
  // El finiquito necesita un perfil: si no hay ninguno elegido, el primero.
  const route = useRoute()
  useEffect(() => {
    const open = route.params?.guideOpen
    if (!open) return
    if (open === 'convenio') setPickConvenio(true)
    if (open === 'calculator') setCalculator(true)
    if (open === 'severance') {
      const job = currentJob || jobs[0]
      if (!job) { setSnack(t('Primero crea tu perfil de trabajo')); return }
      setEditingId(job.id)
      setSeverance(true)
    }
  }, [route.params?.guideTs])

  // Al borrar un perfil, sus turnos pasan a calcularse con el primero que quede.
  const shiftsOfCurrent = currentJob ? entries.filter(e => jobForShift(e, jobs)?.id === currentJob.id).length : 0
  const fallbackJob = jobs.find(j => j.id !== editingId)

  const initialValues = {
    name:                    currentJob?.name || '',
    hourlyRate:              currentJob?.hourlyRate?.toString() || '',
    extraNightRate:          currentJob?.extraNightRate?.toString() || '',
    extraHolidayRate:        currentJob?.extraHolidayRate?.toString() || '',
    contractHours:           currentJob?.contractHours ? currentJob.contractHours.toString() : '',
    weeklyHoursLimit:        currentJob?.weeklyHoursLimit ? currentJob.weeklyHoursLimit.toString() : '',
    overtimeRate:            currentJob?.overtimeRate ? currentJob.overtimeRate.toString() : '',
    irpfReduction:           currentJob?.irpfReduction?.toString() || '',
    socialSecurityReduction: currentJob?.socialSecurityReduction?.toString() || '',
    earningsExtras:          currentJob?.earningsExtras || [],
    deductionExtras:         currentJob?.deductionExtras || [],
    otherConcepts:           currentJob?.otherConcepts || [],
    extraPaysCount:          String(currentJob?.extraPaysCount ?? 0),
    extraPayAmount:          currentJob?.extraPayAmount ? currentJob.extraPayAmount.toString() : '',
    extraPaysMode:           currentJob?.extraPaysMode === 'prorated' ? 'prorated' : 'months',
    convenioId:              currentJob?.convenioId || '',
    irpfMode:                currentJob?.irpfMode === 'auto' ? 'auto' : 'manual',
    annualGross:             currentJob?.annualGross ? currentJob.annualGross.toString() : ''
  }

  // Valores del formulario (texto) a partir de un convenio
  const formFromConvenio = (c, values) => {
    const job = jobFromConvenio(c)
    const str = n => (n ? String(n) : '')
    return {
      ...values,
      name: values.name || t(c.sector),
      hourlyRate: str(job.hourlyRate),
      extraNightRate: str(job.extraNightRate),
      extraHolidayRate: str(job.extraHolidayRate),
      contractHours: str(job.contractHours),
      weeklyHoursLimit: str(job.weeklyHoursLimit),
      overtimeRate: str(job.overtimeRate),
      otherConcepts: job.otherConcepts.map(o => ({ ...o, description: t(o.description) })),
      extraPaysCount: String(job.extraPaysCount),
      extraPayAmount: str(job.extraPayAmount),
      extraPaysMode: job.extraPaysMode,
      convenioId: c.id
    }
  }

  const handleDelete = () => {
    const name = currentJob?.name
    deleteJob(currentJob.id)
    setEditingId(null)
    setConfirmDelete(false)
    setSnack(t('Perfil «{name}» eliminado', { name }))
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader title={t('Perfil')} subtitle={t('Tus trabajos, sueldo y pluses')} />
      <View style={styles.card}>
      <Text style={styles.title}>{t('Perfiles de trabajo')}</Text>

      {/* Selección de perfil */}
      <RadioButton.Group
        onValueChange={setEditingId}
        value={editingId}
      >
        {jobs.map(job => (
          <View key={job.id} style={styles.jobRow}>
            <MaterialCommunityIcons name="circle" size={12} color={jobColor(jobs, job.id)} style={styles.jobDot} />
            <View style={styles.flexOnly}>
              <RadioButton.Item
                value={job.id}
                label={job.name || `${t('Perfil')} ${job.id}`}
                position="trailing"
                labelStyle={styles.radioLabel}
                style={styles.radioItem}
              />
            </View>
          </View>
        ))}
      </RadioButton.Group>

      <Button
        mode="outlined"
        onPress={() => setEditingId(null)}
        icon="plus"
        style={styles.newButton}
      >
        {t('Nuevo perfil')}
      </Button>
      </View>

      <Formik
        enableReinitialize
        initialValues={initialValues}
        validationSchema={JobSchema}
        onSubmit={(values, { resetForm }) => {
          const jobData = {
            id:                       editingId || Date.now().toString(),
            name:                     values.name.trim() || currentJob?.name || `${t('Perfil')} ${jobs.length + 1}`,
            hourlyRate:               parseFloat(values.hourlyRate || 0),
            extraNightRate:           parseFloat(values.extraNightRate || 0),
            extraHolidayRate:         parseFloat(values.extraHolidayRate || 0),
            contractHours:            parseFloat(values.contractHours || 0),
            weeklyHoursLimit:         parseFloat(values.weeklyHoursLimit || 0),
            overtimeRate:             parseFloat(values.overtimeRate || 0),
            irpfReduction:            parseFloat(values.irpfReduction || 0),
            socialSecurityReduction:  parseFloat(values.socialSecurityReduction || 0),
            earningsExtras:           values.earningsExtras,
            deductionExtras:          values.deductionExtras,
            otherConcepts:            values.otherConcepts,
            extraPaysCount:           parseInt(values.extraPaysCount, 10) || 0,
            extraPayAmount:           parseFloat(values.extraPayAmount || 0),
            extraPaysMode:            values.extraPaysMode,
            ...(values.irpfMode === 'auto' ? { irpfMode: 'auto' } : {}),
            ...(parseFloat(values.annualGross) > 0 ? { annualGross: parseFloat(values.annualGross) } : {}),
            ...(values.convenioId ? { convenioId: values.convenioId } : {})
          }
          if (editingId) updateJob(jobData)
          else addJob(jobData)

          setSnack(editingId ? t('Perfil actualizado') : t('Perfil creado'))
          resetForm()
          setEditingId(jobData.id)
        }}
      >
        {({
          handleBlur,
          handleSubmit,
          values,
          errors,
          touched,
          setFieldValue,
          setValues
        }) => {
          const convenio = findConvenio(values.convenioId)
          return (
          <View style={[styles.card, styles.form]}>
            <Text style={styles.title}>{editingId ? t('Editar «{name}»', { name: currentJob?.name || '' }) : t('Nuevo perfil')}</Text>

            <TextInput
              label={t('Nombre del perfil (p. ej. Hospital, Bar…)')}
              accessibilityLabel={t('Nombre del perfil')}
              mode="outlined"
              value={values.name}
              onChangeText={text => setFieldValue('name', text)}
              onBlur={handleBlur('name')}
              style={styles.input}
            />

            <Button mode="outlined" icon="file-document-outline" onPress={() => setPickConvenio(true)} style={styles.addButton}>
              {t('Rellenar con un convenio')}
            </Button>
            {convenio && (
              <View style={styles.convenioNote} testID="convenio-note">
                <Text style={styles.convenioTitle}>{t(convenio.name)} · {statusLabel(t, convenio)}</Text>
                {!!convenio.notes && <Text style={styles.hint}>{t(convenio.notes)}</Text>}
                <Text style={styles.hint}>{t('Son cifras de partida: compruébalas con tu nómina o tu convenio y cámbialas si no coinciden.')}</Text>
                <Button compact mode="text" icon="open-in-new" style={styles.sourceButton} onPress={() => Linking.openURL(convenio.sourceUrl)}>
                  {convenio.status === 'plantilla' ? t('Buscar mi convenio') : t('Ver fuente')}
                </Button>
              </View>
            )}

            <Portal>
              <Dialog visible={pickConvenio} onDismiss={() => setPickConvenio(false)} style={styles.dialog}>
                <Dialog.Title>{t('Elige tu convenio')}</Dialog.Title>
                <Dialog.Content style={styles.dialogScroll}>
                  <ConvenioList onSelect={c => {
                    setValues(formFromConvenio(c, values))
                    setPickConvenio(false)
                    setSnack(t('Datos de «{name}» puestos: revisa y guarda', { name: t(c.name) }))
                  }} />
                </Dialog.Content>
                <Dialog.Actions>
                  <Button onPress={() => setPickConvenio(false)}>{t('Cancelar')}</Button>
                </Dialog.Actions>
              </Dialog>
            </Portal>

            {/* BLOQUE 1: REMUNERACIONES */}
            <Text style={styles.blockTitle}>{t('1. Remuneraciones')}</Text>
            {['hourlyRate', 'extraNightRate', 'extraHolidayRate', 'contractHours', 'weeklyHoursLimit', 'overtimeRate'].map(field => (
              <React.Fragment key={field}>
                <TextInput
                  label={t(FIELD_LABELS[field])}
                  accessibilityLabel={t(FIELD_LABELS[field])}
                  mode="outlined"
                  keyboardType="numeric"
                  value={values[field]}
                  onChangeText={text => setFieldValue(field, normalizeDecimal(text))}
                  onBlur={handleBlur(field)}
                  style={styles.input}
                />
                {touched[field] && errors[field] && (
                  <Text style={styles.error}>{t(errors[field])}</Text>
                )}
              </React.Fragment>
            ))}
            <FieldArray name="earningsExtras">
              {({ push, remove }) => (
                <>
                  <Divider style={styles.divider}/>
                  <Text style={styles.subTitle}>{t('Conceptos extra (+ €/mes, tributan)')}</Text>
                  {Array.isArray(values.earningsExtras) && values.earningsExtras.map((_, i) => (
                    <View key={i} style={styles.row}>
                      <TextInput
                        placeholder={t('Descripción')}
                        mode="outlined"
                        style={[styles.input, styles.flex]}
                        value={values.earningsExtras[i].description}
                        onChangeText={t => setFieldValue(`earningsExtras[${i}].description`, t)}
                      />
                      <TextInput
                        placeholder="€"
                        mode="outlined"
                        keyboardType="numeric"
                        style={[styles.input, styles.wide]}
                        value={values.earningsExtras[i].amount}
                        onChangeText={t => setFieldValue(`earningsExtras[${i}].amount`, normalizeDecimal(t))}
                      />
                      <IconButton icon="delete" size={20} onPress={() => remove(i)} />
                    </View>
                  ))}
                  <Button
                    mode="outlined"
                    onPress={() => push({ description:'', amount:'' })}
                    icon="plus"
                    style={styles.addButton}
                  >
                    {t('Añadir remuneración')}
                  </Button>
                </>
              )}
            </FieldArray>

            {/* Pagas extra */}
            <Divider style={styles.divider}/>
            <Text style={styles.subTitle}>{t('Pagas extra')}</Text>
            <SegmentedButtons
              value={values.extraPaysCount}
              onValueChange={v => setFieldValue('extraPaysCount', v)}
              buttons={['0', '1', '2', '3', '4'].map(v => ({ value: v, label: v, accessibilityLabel: t('{n} pagas extra', { n: v }), style: styles.segBtn }))}
              style={styles.segmented}
            />
            {values.extraPaysCount !== '0' && (
              <>
                <TextInput
                  label={t('Importe bruto de cada paga (€)')}
                  accessibilityLabel={t('Importe de cada paga extra')}
                  mode="outlined"
                  keyboardType="numeric"
                  value={values.extraPayAmount}
                  onChangeText={text => setFieldValue('extraPayAmount', normalizeDecimal(text))}
                  style={styles.input}
                />
                <SegmentedButtons
                  value={values.extraPaysMode}
                  onValueChange={v => setFieldValue('extraPaysMode', v)}
                  buttons={[{ value: 'months', label: t('En su mes') }, { value: 'prorated', label: t('Prorrateadas') }]}
                  style={styles.segmented}
                />
                <Text style={styles.hint}>
                  {values.extraPaysMode === 'prorated'
                    ? t('Cada mes se suma la parte proporcional: {n} × importe / 12.', { n: values.extraPaysCount })
                    : t('Se cobran en {months}.', { months: EXTRA_PAY_MONTHS[values.extraPaysCount].map(monthName).join(', ').replace(/, ([^,]*)$/, ` ${t('y')} $1`) })}
                </Text>
              </>
            )}

            {/* BLOQUE 2: DEDUCCIONES */}
            <Text style={styles.blockTitle}>{t('2. Deducciones (% del bruto)')}</Text>
            <Text style={styles.subTitle}>{t('IRPF')}</Text>
            <SegmentedButtons
              value={values.irpfMode}
              onValueChange={v => setFieldValue('irpfMode', v)}
              buttons={[
                { value: 'manual', label: t('Lo pongo yo') },
                { value: 'auto', label: t('Calcularlo'), icon: 'calculator-variant-outline' }
              ]}
              style={styles.segmented}
            />
            {values.irpfMode === 'auto' && (() => {
              const n = v => parseFloat(v || 0) || 0
              const draft = {
                ...(currentJob || {}), id: editingId || '__nuevo__', irpfMode: 'auto',
                hourlyRate: n(values.hourlyRate), contractHours: n(values.contractHours),
                socialSecurityReduction: n(values.socialSecurityReduction), annualGross: n(values.annualGross),
                earningsExtras: values.earningsExtras, extraPaysCount: parseInt(values.extraPaysCount, 10) || 0,
                extraPayAmount: n(values.extraPayAmount)
              }
              const others = jobs.filter(j => j.id !== draft.id)
              const auto = applyAutoIrpf([draft, ...others], { entries, holidays, settings })[0].irpfAuto
              return (
                <View style={styles.convenioNote} testID="irpf-auto">
                  <Text style={styles.irpfRate}>{t('Retención calculada: {rate} %', { rate: dec(auto.rate) })}</Text>
                  <Text style={styles.hint}>
                    {auto.source === 'manual' ? t('Con un bruto anual de {amount}.', { amount: eur(auto.annualGross) })
                      : auto.source === 'shifts' ? t('Con un bruto anual previsto de {amount} (media de tus últimos {n} meses).', { amount: eur(auto.annualGross), n: auto.months })
                      : t('Con un bruto anual previsto de {amount} (según tu jornada de contrato).', { amount: eur(auto.annualGross) })}
                    {auto.exempt ? ' ' + t('No llega al mínimo para retener.') : ''}
                  </Text>
                  {!settings.taxProfile && <Text style={styles.hint}>{t('Aún no has puesto tus datos personales: se calcula como si no tuvieras hijos ni otras situaciones.')}</Text>}
                  {auto.foral && <Text style={[styles.hint, styles.warn]}>{t('País Vasco y Navarra tienen sus propias tablas: este cálculo usa las del resto de España.')}</Text>}
                  <TextInput
                    label={t('Bruto anual previsto (€, opcional)')}
                    accessibilityLabel={t('Bruto anual previsto')}
                    mode="outlined" keyboardType="numeric" value={values.annualGross}
                    onChangeText={text => setFieldValue('annualGross', normalizeDecimal(text))}
                    style={styles.input}
                  />
                  <Text style={styles.hint}>{t('Estimación con el método de Hacienda (tablas de {year}). Te orienta, pero no sustituye a la declaración de la renta.', { year: auto.tablesYear })}</Text>
                  <Button compact mode="text" icon="account-edit-outline" style={styles.sourceButton}
                    onPress={() => navigation.navigate('Configurar')}>
                    {t('Tus datos para el IRPF')}
                  </Button>
                </View>
              )
            })()}
            {(values.irpfMode === 'auto' ? ['socialSecurityReduction'] : ['irpfReduction', 'socialSecurityReduction']).map(field => (
              <React.Fragment key={field}>
                <TextInput
                  label={t(FIELD_LABELS[field])}
                  accessibilityLabel={t(FIELD_LABELS[field])}
                  mode="outlined"
                  keyboardType="numeric"
                  value={values[field]}
                  onChangeText={text => setFieldValue(field, normalizeDecimal(text))}
                  onBlur={handleBlur(field)}
                  style={styles.input}
                />
                {touched[field] && errors[field] && (
                  <Text style={styles.error}>{t(errors[field])}</Text>
                )}
              </React.Fragment>
            ))}
            <FieldArray name="deductionExtras">
              {({ push, remove }) => (
                <>
                  <Divider style={styles.divider}/>
                  <Text style={styles.subTitle}>{t('Otras deducciones (% del bruto)')}</Text>
                  {Array.isArray(values.deductionExtras) && values.deductionExtras.map((_, i) => (
                    <View key={i} style={styles.row}>
                      <TextInput
                        placeholder={t('Descripción')}
                        mode="outlined"
                        style={[styles.input, styles.flex]}
                        value={values.deductionExtras[i].description}
                        onChangeText={t => setFieldValue(`deductionExtras[${i}].description`, t)}
                      />
                      <TextInput
                        placeholder="%"
                        mode="outlined"
                        keyboardType="numeric"
                        style={[styles.input, styles.wide]}
                        value={values.deductionExtras[i].amount}
                        onChangeText={t => setFieldValue(`deductionExtras[${i}].amount`, normalizeDecimal(t))}
                      />
                      <IconButton icon="delete" size={20} onPress={() => remove(i)} />
                    </View>
                  ))}
                  <Button
                    mode="outlined"
                    onPress={() => push({ description:'', amount:'' })}
                    icon="plus"
                    style={styles.addButton}
                  >
                    {t('Añadir deducción')}
                  </Button>
                </>
              )}
            </FieldArray>

            {/* BLOQUE 3: OTROS CONCEPTOS */}
            <Text style={styles.blockTitle}>{t('3. Otros conceptos (+ €/mes, no tributan)')}</Text>
            <Text style={styles.hint}>{t('Dietas, plus de transporte… Se suman al neto.')}</Text>
            <FieldArray name="otherConcepts">
              {({ push, remove }) => (
                <>
                  {Array.isArray(values.otherConcepts) && values.otherConcepts.map((_, i) => (
                    <View key={i} style={styles.row}>
                      <TextInput
                        placeholder={t('Descripción')}
                        mode="outlined"
                        style={[styles.input, styles.flex]}
                        value={values.otherConcepts[i].description}
                        onChangeText={t => setFieldValue(`otherConcepts[${i}].description`, t)}
                      />
                      <TextInput
                        placeholder="€"
                        mode="outlined"
                        keyboardType="numeric"
                        style={[styles.input, styles.wide]}
                        value={values.otherConcepts[i].amount}
                        onChangeText={t => setFieldValue(`otherConcepts[${i}].amount`, normalizeDecimal(t))}
                      />
                      <IconButton icon="delete" size={20} onPress={() => remove(i)} />
                    </View>
                  ))}
                  <View style={styles.buttonRow}>
                    <Button
                      mode="outlined"
                      onPress={() => push({ description:'', amount:'' })}
                      icon="plus"
                      style={styles.addButton}
                    >
                      {t('Añadir concepto')}
                    </Button>
                    <Button
                      mode="contained-tonal"
                      compact
                      onPress={() => setCalculator(true)}
                      icon="calculator-variant-outline"
                      style={styles.addButton}
                    >
                      {t('Calculadora')}
                    </Button>
                  </View>
                </>
              )}
            </FieldArray>

            <ExpenseCalculator
              visible={calculator}
              defaultDays={workDaysPerMonth(entries, jobs, editingId)}
              onDismiss={() => setCalculator(false)}
              onAdd={(result, description, taxableDescription) => {
                setValues(addExpenseToConcepts(values, result, description, taxableDescription))
                setCalculator(false)
                setSnack(result.taxable > 0
                  ? t('Añadido: {exempt} a Otros conceptos y {taxable} a Conceptos extra. Revisa y guarda.', { exempt: eur(result.exempt), taxable: eur(result.taxable) })
                  : t('Añadido {amount} a Otros conceptos. Revisa y guarda.', { amount: eur(result.exempt) }))
              }}
            />

            <Button
              mode="contained"
              onPress={handleSubmit}
              style={styles.saveButton}
            >
              {editingId ? t('Actualizar perfil') : t('Crear perfil')}
            </Button>
            {editingId && (
              <Button mode="outlined" icon="briefcase-remove-outline" onPress={() => setSeverance(true)} style={styles.toolButton}>
                {t('Finiquito e indemnización')}
              </Button>
            )}
            {editingId && (
              <Button
                mode="text"
                onPress={() => setConfirmDelete(true)}
                style={styles.deleteButton}
                textColor={theme.colors.error}
              >
                {t('Eliminar perfil')}
              </Button>
            )}
          </View>
          )
        }}
      </Formik>

      <SeveranceCalculator visible={severance} onDismiss={() => setSeverance(false)} job={currentJob} />
      <Portal>
        <Dialog visible={confirmDelete} onDismiss={() => setConfirmDelete(false)}>
          <Dialog.Title>{t('Eliminar perfil')}</Dialog.Title>
          <Dialog.Content>
            <Text>
              {t('¿Eliminar «{name}»?', { name: currentJob?.name })}
              {shiftsOfCurrent > 0 && (fallbackJob
                ? ' ' + t('Sus {n} turnos se calcularán con «{name}».', { n: shiftsOfCurrent, name: fallbackJob.name })
                : ' ' + t('Sus {n} turnos se quedarán sin perfil (0 €).', { n: shiftsOfCurrent }))}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmDelete(false)}>{t('Cancelar')}</Button>
            <Button textColor={theme.colors.error} onPress={handleDelete}>{t('Eliminar')}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </ScrollView>
    <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={2500}>{snack}</Snackbar>
    </View>
  )
}

const useStyles = makeStyles(t => ({
  screen:          { flex:1, backgroundColor: t.colors.background },
  container:       { padding:16, paddingBottom:32 },
  card:            { ...cardStyle(t), padding:16 },
  title:           { fontFamily: font.semibold, fontSize:17, color: t.colors.onSurface, marginBottom:8 },
  jobRow:          { flexDirection:'row', alignItems:'center' },
  jobDot:          { marginRight: 4 },
  flexOnly:        { flex:1 },
  radioItem:       { paddingVertical:2, paddingHorizontal:8 },
  radioLabel:      { textAlign:'left', fontFamily: font.medium },
  newButton:       { marginTop:8, alignSelf:'flex-start', borderRadius:12 },
  form:            { marginTop:16 },

  blockTitle:      { fontFamily: font.semibold, fontSize:13, color: t.colors.muted, textTransform:'uppercase', letterSpacing:0.8, marginTop:20, marginBottom:8 },
  subTitle:        { fontFamily: font.medium, fontSize:14, color: t.colors.onSurface, marginVertical:8 },
  divider:         { marginVertical:8 },
  segmented:       { marginBottom:8 },
  segBtn:          { minWidth:0 },

  input:           { marginBottom:8, backgroundColor: t.colors.surface },
  row:             { flexDirection:'row', alignItems:'center', marginBottom:8 },
  flex:            { flex:1, marginRight:8 },
  wide:            { width:80, marginRight:8 },
  addButton:       { alignSelf:'flex-start', marginBottom:12, borderRadius:12 },
  buttonRow:       { flexDirection:'row', flexWrap:'wrap', columnGap:8 },

  error:           { fontFamily: font.regular, color: t.colors.error, marginBottom:8, marginLeft:4 },
  hint:            { fontFamily: font.regular, color: t.colors.muted, fontSize:13, marginBottom:8 },
  saveButton:      { marginTop:16, borderRadius:14 },
  deleteButton:    { marginTop:8 },
  toolButton:      { marginTop:12, borderRadius:14 },
  convenioNote:    { backgroundColor: t.colors.surfaceVariant, borderRadius:12, padding:12, marginBottom:12 },
  convenioTitle:   { fontFamily: font.semibold, fontSize:14, color: t.colors.onSurface, marginBottom:4 },
  sourceButton:    { alignSelf:'flex-start', marginLeft:-8 },
  irpfRate:        { fontFamily: font.semibold, fontSize:16, color: t.colors.primary, marginBottom:4 },
  warn:            { color: t.colors.error },
  dialog:          { maxHeight: '85%' },
  dialogScroll:    { paddingHorizontal: 16, maxHeight: 480, paddingBottom: 0 }
}))
