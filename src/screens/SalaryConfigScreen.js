// src/screens/SalaryConfigScreen.js

import React, { useContext, useState } from 'react'
import { View, StyleSheet, ScrollView } from 'react-native'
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
  Snackbar
} from 'react-native-paper'
import { Formik, FieldArray } from 'formik'
import * as Yup from 'yup'
import { AppContext } from '../context/AppContext'
import HolidaySettings from '../components/HolidaySettings'
import BackupSettings from '../components/BackupSettings'
import { jobForShift } from '../utils/shifts'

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
  weeklyHoursLimit:        'Jornada semanal (h) para horas extra',
  overtimeRate:            'Plus horas extra (€/h)',
  irpfReduction:           'Retención IRPF (%)',
  socialSecurityReduction: 'Seguridad Social (%)'
}

// Validación
const JobSchema = Yup.object().shape({
  name:       Yup.string().min(1, 'Debe tener al menos 1 carácter').notRequired(),
  hourlyRate: Yup.number().min(0, 'No negativo').notRequired(),
  extraNightRate:         Yup.number().min(0, 'No negativo').notRequired(),
  extraHolidayRate:       Yup.number().min(0, 'No negativo').notRequired(),
  weeklyHoursLimit:       Yup.number().min(0, 'No negativo').max(168, 'Máximo 168 h').notRequired(),
  overtimeRate:           Yup.number().min(0, 'No negativo').notRequired(),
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

export default function SalaryConfigScreen() {
  const insets = useSafeAreaInsets()
  const { jobs = [], entries = [], addJob, updateJob, deleteJob } = useContext(AppContext)
  const [editingId, setEditingId] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [snack, setSnack] = useState('')
  const currentJob = jobs.find(j => j.id === editingId)

  // Al borrar un perfil, sus turnos pasan a calcularse con el primero que quede.
  const shiftsOfCurrent = currentJob ? entries.filter(e => jobForShift(e, jobs)?.id === currentJob.id).length : 0
  const fallbackJob = jobs.find(j => j.id !== editingId)

  const initialValues = {
    name:                    currentJob?.name || '',
    hourlyRate:              currentJob?.hourlyRate?.toString() || '',
    extraNightRate:          currentJob?.extraNightRate?.toString() || '',
    extraHolidayRate:        currentJob?.extraHolidayRate?.toString() || '',
    weeklyHoursLimit:        currentJob?.weeklyHoursLimit ? currentJob.weeklyHoursLimit.toString() : '',
    overtimeRate:            currentJob?.overtimeRate ? currentJob.overtimeRate.toString() : '',
    irpfReduction:           currentJob?.irpfReduction?.toString() || '',
    socialSecurityReduction: currentJob?.socialSecurityReduction?.toString() || '',
    earningsExtras:          currentJob?.earningsExtras || [],
    deductionExtras:         currentJob?.deductionExtras || [],
    otherConcepts:           currentJob?.otherConcepts || []
  }

  const handleDelete = () => {
    const name = currentJob?.name
    deleteJob(currentJob.id)
    setEditingId(null)
    setConfirmDelete(false)
    setSnack(`Perfil «${name}» eliminado`)
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Perfiles de trabajo</Text>

      {/* Selección de perfil */}
      <RadioButton.Group
        onValueChange={setEditingId}
        value={editingId}
      >
        {jobs.map(job => (
          <RadioButton.Item
            key={job.id}
            value={job.id}
            label={job.name || `Perfil ${job.id}`}
            position="leading"
            labelStyle={styles.radioLabel}
            style={styles.radioItem}
          />
        ))}
      </RadioButton.Group>

      <Button
        mode="outlined"
        onPress={() => setEditingId(null)}
        style={styles.newButton}
      >
        + Nuevo perfil
      </Button>

      <Formik
        enableReinitialize
        initialValues={initialValues}
        validationSchema={JobSchema}
        onSubmit={(values, { resetForm }) => {
          const jobData = {
            id:                       editingId || Date.now().toString(),
            name:                     values.name.trim() || currentJob?.name || `Perfil ${jobs.length + 1}`,
            hourlyRate:               parseFloat(values.hourlyRate || 0),
            extraNightRate:           parseFloat(values.extraNightRate || 0),
            extraHolidayRate:         parseFloat(values.extraHolidayRate || 0),
            weeklyHoursLimit:         parseFloat(values.weeklyHoursLimit || 0),
            overtimeRate:             parseFloat(values.overtimeRate || 0),
            irpfReduction:            parseFloat(values.irpfReduction || 0),
            socialSecurityReduction:  parseFloat(values.socialSecurityReduction || 0),
            earningsExtras:           values.earningsExtras,
            deductionExtras:          values.deductionExtras,
            otherConcepts:            values.otherConcepts
          }
          if (editingId) updateJob(jobData)
          else addJob(jobData)

          setSnack(editingId ? 'Perfil actualizado' : 'Perfil creado')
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
          setFieldValue
        }) => (
          <View style={styles.form}>

            <TextInput
              label="Nombre del perfil (p. ej. Hospital, Bar…)"
              accessibilityLabel="Nombre del perfil"
              mode="outlined"
              value={values.name}
              onChangeText={text => setFieldValue('name', text)}
              onBlur={handleBlur('name')}
              style={styles.input}
            />

            {/* BLOQUE 1: REMUNERACIONES */}
            <Text style={styles.blockTitle}>1. Remuneraciones</Text>
            {['hourlyRate', 'extraNightRate', 'extraHolidayRate', 'weeklyHoursLimit', 'overtimeRate'].map(field => (
              <React.Fragment key={field}>
                <TextInput
                  label={FIELD_LABELS[field]}
                  accessibilityLabel={FIELD_LABELS[field]}
                  mode="outlined"
                  keyboardType="numeric"
                  value={values[field]}
                  onChangeText={text => setFieldValue(field, normalizeDecimal(text))}
                  onBlur={handleBlur(field)}
                  style={styles.input}
                />
                {touched[field] && errors[field] && (
                  <Text style={styles.error}>{errors[field]}</Text>
                )}
              </React.Fragment>
            ))}
            <FieldArray name="earningsExtras">
              {({ push, remove }) => (
                <>
                  <Divider style={styles.divider}/>
                  <Text style={styles.subTitle}>Conceptos extra (+ €/mes, tributan)</Text>
                  {Array.isArray(values.earningsExtras) && values.earningsExtras.map((_, i) => (
                    <View key={i} style={styles.row}>
                      <TextInput
                        placeholder="Descripción"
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
                    style={styles.addButton}
                  >
                    + Añadir remuneración
                  </Button>
                </>
              )}
            </FieldArray>

            {/* BLOQUE 2: DEDUCCIONES */}
            <Text style={styles.blockTitle}>2. Deducciones (% del bruto)</Text>
            {['irpfReduction', 'socialSecurityReduction'].map(field => (
              <React.Fragment key={field}>
                <TextInput
                  label={FIELD_LABELS[field]}
                  accessibilityLabel={FIELD_LABELS[field]}
                  mode="outlined"
                  keyboardType="numeric"
                  value={values[field]}
                  onChangeText={text => setFieldValue(field, normalizeDecimal(text))}
                  onBlur={handleBlur(field)}
                  style={styles.input}
                />
                {touched[field] && errors[field] && (
                  <Text style={styles.error}>{errors[field]}</Text>
                )}
              </React.Fragment>
            ))}
            <FieldArray name="deductionExtras">
              {({ push, remove }) => (
                <>
                  <Divider style={styles.divider}/>
                  <Text style={styles.subTitle}>Otras deducciones (% del bruto)</Text>
                  {Array.isArray(values.deductionExtras) && values.deductionExtras.map((_, i) => (
                    <View key={i} style={styles.row}>
                      <TextInput
                        placeholder="Descripción"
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
                    style={styles.addButton}
                  >
                    + Añadir deducción
                  </Button>
                </>
              )}
            </FieldArray>

            {/* BLOQUE 3: OTROS CONCEPTOS */}
            <Text style={styles.blockTitle}>3. Otros conceptos (+ €/mes, no tributan)</Text>
            <Text style={styles.hint}>Dietas, plus de transporte… Se suman al neto.</Text>
            <FieldArray name="otherConcepts">
              {({ push, remove }) => (
                <>
                  {Array.isArray(values.otherConcepts) && values.otherConcepts.map((_, i) => (
                    <View key={i} style={styles.row}>
                      <TextInput
                        placeholder="Descripción"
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
                  <Button
                    mode="outlined"
                    onPress={() => push({ description:'', amount:'' })}
                    style={styles.addButton}
                  >
                    + Añadir concepto
                  </Button>
                </>
              )}
            </FieldArray>

            <Button
              mode="contained"
              onPress={handleSubmit}
              style={styles.saveButton}
            >
              {editingId ? 'Actualizar perfil' : 'Crear perfil'}
            </Button>
            {editingId && (
              <Button
                mode="text"
                onPress={() => setConfirmDelete(true)}
                style={styles.deleteButton}
                textColor="#DC2626"
              >
                Eliminar perfil
              </Button>
            )}
          </View>
        )}
      </Formik>

      <HolidaySettings />
      <BackupSettings />
      <Portal>
        <Dialog visible={confirmDelete} onDismiss={() => setConfirmDelete(false)}>
          <Dialog.Title>Eliminar perfil</Dialog.Title>
          <Dialog.Content>
            <Text>
              ¿Eliminar «{currentJob?.name}»?
              {shiftsOfCurrent > 0 && (fallbackJob
                ? ` Sus ${shiftsOfCurrent} turnos se calcularán con «${fallbackJob.name}».`
                : ` Sus ${shiftsOfCurrent} turnos se quedarán sin perfil (0 €).`)}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmDelete(false)}>Cancelar</Button>
            <Button textColor="#DC2626" onPress={handleDelete}>Eliminar</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </ScrollView>
    <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={2500}>{snack}</Snackbar>
    </View>
  )
}

const styles = StyleSheet.create({
  screen:          { flex:1, backgroundColor:'#fff' },
  container:       { padding:16, paddingBottom:32 },
  title:           { fontSize:18, fontWeight:'600', marginBottom:12 },
  radioItem:       { paddingVertical:2 },
  radioLabel:      { textAlign:'left' },
  newButton:       { marginVertical:12 },
  form:            { marginTop:8 },

  blockTitle:      { fontSize:16, fontWeight:'600', marginTop:16 },
  subTitle:        { fontSize:14, fontWeight:'500', marginVertical:8 },
  divider:         { marginVertical:8 },

  input:           { marginBottom:8 },
  row:             { flexDirection:'row', alignItems:'center', marginBottom:8 },
  flex:            { flex:1, marginRight:8 },
  wide:            { width:80, marginRight:8 },
  addButton:       { alignSelf:'flex-start', marginBottom:12 },

  error:           { color:'red', marginBottom:8, marginLeft:4 },
  hint:            { color:'#6B7280', fontSize:13, marginBottom:8 },
  saveButton:      { marginTop:12 },
  deleteButton:    { marginTop:8 }
})
