// src/screens/SalaryConfigScreen.js

import React, { useContext, useState } from 'react'
import { View, StyleSheet, ScrollView, Alert } from 'react-native'
import {
  TextInput,
  Button,
  Text,
  RadioButton,
  IconButton,
  Divider
} from 'react-native-paper'
import { Formik, FieldArray } from 'formik'
import * as Yup from 'yup'
import { AppContext } from '../context/AppContext'
import HolidaySettings from '../components/HolidaySettings'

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
  irpfReduction:           'Retención IRPF (%)',
  socialSecurityReduction: 'Seguridad Social (%)'
}

// Validación
const JobSchema = Yup.object().shape({
  name:       Yup.string().min(1, 'Debe tener al menos 1 carácter').notRequired(),
  hourlyRate: Yup.number().min(0, 'No negativo').notRequired(),
  extraNightRate:         Yup.number().min(0, 'No negativo').notRequired(),
  extraHolidayRate:       Yup.number().min(0, 'No negativo').notRequired(),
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
  const { jobs = [], addJob, updateJob, deleteJob } = useContext(AppContext)
  const [editingId, setEditingId] = useState(null)
  const currentJob = jobs.find(j => j.id === editingId)

  const initialValues = {
    name:                    currentJob?.name || '',
    hourlyRate:              currentJob?.hourlyRate?.toString() || '',
    extraNightRate:          currentJob?.extraNightRate?.toString() || '',
    extraHolidayRate:        currentJob?.extraHolidayRate?.toString() || '',
    irpfReduction:           currentJob?.irpfReduction?.toString() || '',
    socialSecurityReduction: currentJob?.socialSecurityReduction?.toString() || '',
    earningsExtras:          currentJob?.earningsExtras || [],
    deductionExtras:         currentJob?.deductionExtras || [],
    otherConcepts:           currentJob?.otherConcepts || []
  }

  const handleDelete = () => {
    Alert.alert(
      'Eliminar perfil',
      `¿Seguro que quieres eliminar "${currentJob?.name}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            deleteJob(currentJob.id)
            setEditingId(null)
          }
        }
      ]
    )
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Perfiles de Trabajo</Text>

      {/* Selección de perfil */}
      <RadioButton.Group
        onValueChange={setEditingId}
        value={editingId}
      >
        {jobs.map(job => (
          <View key={job.id} style={styles.radioItem}>
            <RadioButton value={job.id} />
            <Text>{job.name || `Perfil ${job.id}`}</Text>
          </View>
        ))}
      </RadioButton.Group>

      <Button
        mode="outlined"
        onPress={() => setEditingId(null)}
        style={styles.newButton}
      >
        + Nuevo Perfil
      </Button>

      <Formik
        enableReinitialize
        initialValues={initialValues}
        validationSchema={JobSchema}
        onSubmit={(values, { resetForm }) => {
          const jobData = {
            id:                       editingId || Date.now().toString(),
            name:                     values.name.trim(),
            hourlyRate:               parseFloat(values.hourlyRate || 0),
            extraNightRate:           parseFloat(values.extraNightRate || 0),
            extraHolidayRate:         parseFloat(values.extraHolidayRate || 0),
            irpfReduction:            parseFloat(values.irpfReduction || 0),
            socialSecurityReduction:  parseFloat(values.socialSecurityReduction || 0),
            earningsExtras:           values.earningsExtras,
            deductionExtras:          values.deductionExtras,
            otherConcepts:            values.otherConcepts
          }
          if (editingId) updateJob(jobData)
          else addJob(jobData)

          Alert.alert(
            'Guardado',
            editingId ? 'Perfil actualizado.' : 'Perfil creado.'
          )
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
            {['hourlyRate', 'extraNightRate', 'extraHolidayRate'].map(field => (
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
              {editingId ? 'Actualizar Perfil' : 'Crear Perfil'}
            </Button>
            {editingId && (
              <Button
                mode="text"
                onPress={handleDelete}
                style={styles.deleteButton}
                color="red"
              >
                Eliminar Perfil
              </Button>
            )}
          </View>
        )}
      </Formik>

      <HolidaySettings />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container:       { padding:16, backgroundColor:'#fff' },
  title:           { fontSize:18, fontWeight:'600', marginBottom:12 },
  radioItem:       { flexDirection:'row', alignItems:'center', marginBottom:4 },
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
