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

// Normaliza decimales: acepta coma o punto, hasta 2 decimales
const normalizeDecimal = value => {
  const val = value.replace(',', '.')
  const match = val.match(/^\d*\.?\d{0,2}$/)
  return match ? val : val.slice(0, -1)
}

// Esquema de validación
const JobSchema = Yup.object().shape({
  name:                   Yup.string().min(1, 'Debe tener al menos 1 carácter').required('Requerido'),
  hourlyRate:             Yup.number().min(0,'No negativo').required('Requerido'),
  extraNightRate:         Yup.number().min(0,'No negativo').required('Requerido'),
  extraHolidayRate:       Yup.number().min(0,'No negativo').required('Requerido'),
  irpfReduction:          Yup.number().min(0,'No negativo').max(100,'Hasta 100%').required('Requerido'),
  socialSecurityReduction:Yup.number().min(0,'No negativo').max(100,'Hasta 100%').required('Requerido'),
  earningsExtras:  Yup.array().of(
    Yup.object().shape({
      description: Yup.string().required('Requerido'),
      amount:      Yup.number().min(0,'No negativo').required('Requerido')
    })
  ),
  deductionExtras: Yup.array().of(
    Yup.object().shape({
      description: Yup.string().required('Requerido'),
      amount:      Yup.number().min(0,'No negativo').required('Requerido')
    })
  ),
  otherConcepts:  Yup.array().of(
    Yup.object().shape({
      description: Yup.string().required('Requerido'),
      amount:      Yup.number().min(0,'No negativo').required('Requerido')
    })
  )
})

export default function SalaryConfigScreen() {
  const { jobs = [], addJob, updateJob, deleteJob } = useContext(AppContext)
  const [editingId, setEditingId] = useState(jobs[0]?.id || null)
  const currentJob = jobs.find(j => j.id === editingId)

  // Inicializa el formulario según perfil seleccionado, con '0' por defecto en numéricos
  const initialValues = {
    name:                    currentJob?.name || '',
    hourlyRate:              currentJob?.hourlyRate?.toString() || '0',
    extraNightRate:          currentJob?.extraNightRate?.toString() || '0',
    extraHolidayRate:        currentJob?.extraHolidayRate?.toString() || '0',
    irpfReduction:           currentJob?.irpfReduction?.toString() || '0',
    socialSecurityReduction: currentJob?.socialSecurityReduction?.toString() || '0',
    earningsExtras:          currentJob?.earningsExtras?.map(e => ({
                               description: e.description,
                               amount:       e.amount.toString()
                             })) || [],
    deductionExtras:         currentJob?.deductionExtras?.map(e => ({
                               description: e.description,
                               amount:       e.amount.toString()
                             })) || [],
    otherConcepts:           currentJob?.otherConcepts?.map(e => ({
                               description: e.description,
                               amount:       e.amount.toString()
                             })) || []
  }

  const handleDelete = () => {
    if (!currentJob) return
    Alert.alert(
      'Eliminar perfil',
      `¿Seguro que quieres eliminar "${currentJob.name}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            deleteJob(currentJob.id)
            setEditingId(jobs[0]?.id || null)
          }
        }
      ]
    )
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Perfiles de Trabajo</Text>

      {/* Selector de perfil */}
      <RadioButton.Group onValueChange={setEditingId} value={editingId}>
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
            hourlyRate:               parseFloat(values.hourlyRate),
            extraNightRate:           parseFloat(values.extraNightRate),
            extraHolidayRate:         parseFloat(values.extraHolidayRate),
            irpfReduction:            parseFloat(values.irpfReduction),
            socialSecurityReduction:  parseFloat(values.socialSecurityReduction),
            earningsExtras:           values.earningsExtras.map(e => ({ description: e.description, amount: parseFloat(e.amount) })),
            deductionExtras:          values.deductionExtras.map(e => ({ description: e.description, amount: parseFloat(e.amount) })),
            otherConcepts:            values.otherConcepts.map(e => ({ description: e.description, amount: parseFloat(e.amount) }))
          }

          if (editingId && currentJob) {
            updateJob(jobData)
            Alert.alert('Guardado', 'Perfil actualizado.')
          } else {
            addJob(jobData)
            Alert.alert('Guardado', 'Perfil creado.')
          }

          resetForm()
          setEditingId(jobData.id)
        }}
      >
        {({
          handleChange,
          handleBlur,
          handleSubmit,
          values,
          errors,
          touched,
          setFieldValue
        }) => (
          <View style={styles.form}>

            {/* Nombre */}
            <TextInput
              label="Nombre del perfil"
              mode="outlined"
              value={values.name}
              onChangeText={handleChange('name')}
              onBlur={handleBlur('name')}
              style={styles.input}
              error={touched.name && !!errors.name}
            />
            {touched.name && errors.name && (
              <Text style={styles.error}>{errors.name}</Text>
            )}

            {/* Bloque 1: Remuneraciones */}
            <Text style={styles.blockTitle}>1. Remuneraciones</Text>
            {[
              { field: 'hourlyRate', label: 'Salario base (€/h)' },
              { field: 'extraNightRate', label: 'Plus nocturnidad (€/h)' },
              { field: 'extraHolidayRate', label: 'Plus festivos (€/h)' }
            ].map(({ field, label }) => (
              <React.Fragment key={field}>
                <TextInput
                  label={label}
                  mode="outlined"
                  keyboardType="numeric"
                  value={values[field]}
                  onChangeText={text => setFieldValue(field, normalizeDecimal(text))}
                  onBlur={() => {
                    if (!values[field]) setFieldValue(field, '0')
                    handleBlur(field)
                  }}
                  style={styles.input}
                  error={touched[field] && !!errors[field]}
                />
                {touched[field] && errors[field] && (
                  <Text style={styles.error}>{errors[field]}</Text>
                )}
              </React.Fragment>
            ))}

            {/* Extras de ingresos */}
            <FieldArray name="earningsExtras">
              {({ push, remove }) => (
                <>
                  <Divider style={styles.divider}/>
                  <Text style={styles.subTitle}>Conceptos extra (+)</Text>
                  {values.earningsExtras.map((_, i) => (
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
                        onBlur={() => {
                          if (!values.earningsExtras[i].amount) {
                            setFieldValue(`earningsExtras[${i}].amount`, '0')
                          }
                        }}
                      />
                      <IconButton icon="delete" size={20} onPress={() => remove(i)} />
                    </View>
                  ))}
                  <Button
                    mode="outlined"
                    onPress={() => push({ description: '', amount: '0' })}
                    style={styles.addButton}
                  >
                    + Añadir remuneración
                  </Button>
                </>
              )}
            </FieldArray>

            {/* Bloque 2: Deducciones */}
            <Text style={styles.blockTitle}>2. Deducciones (%)</Text>
            {[
              { field: 'irpfReduction', label: 'Reducción IRPF (%)' },
              { field: 'socialSecurityReduction', label: 'Reducción SS (%)' }
            ].map(({ field, label }) => (
              <React.Fragment key={field}>
                <TextInput
                  label={label}
                  mode="outlined"
                  keyboardType="numeric"
                  value={values[field]}
                  onChangeText={text => setFieldValue(field, normalizeDecimal(text))}
                  onBlur={() => {
                    if (!values[field]) setFieldValue(field, '0')
                    handleBlur(field)
                  }}
                  style={styles.input}
                  error={touched[field] && !!errors[field]}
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
                  <Text style={styles.subTitle}>Otras deducciones (-)</Text>
                  {values.deductionExtras.map((_, i) => (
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
                        onBlur={() => {
                          if (!values.deductionExtras[i].amount) {
                            setFieldValue(`deductionExtras[${i}].amount`, '0')
                          }
                        }}
                      />
                      <IconButton icon="delete" size={20} onPress={() => remove(i)} />
                    </View>
                  ))}
                  <Button
                    mode="outlined"
                    onPress={() => push({ description: '', amount: '0' })}
                    style={styles.addButton}
                  >
                    + Añadir deducción
                  </Button>
                </>
              )}
            </FieldArray>

            {/* Bloque 3: Otros conceptos */}
            <Text style={styles.blockTitle}>3. Otros conceptos (€)</Text>
            <FieldArray name="otherConcepts">
              {({ push, remove }) => (
                <>
                  {values.otherConcepts.map((_, i) => (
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
                        onBlur={() => {
                          if (!values.otherConcepts[i].amount) {
                            setFieldValue(`otherConcepts[${i}].amount`, '0')
                          }
                        }}
                      />
                      <IconButton icon="delete" size={20} onPress={() => remove(i)} />
                    </View>
                  ))}
                  <Button
                    mode="outlined"
                    onPress={() => push({ description: '', amount: '0' })}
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
              {editingId && currentJob ? 'Actualizar Perfil' : 'Crear Perfil'}
            </Button>
            {editingId && currentJob && (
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
  saveButton:      { marginTop:12 },
  deleteButton:    { marginTop:8 }
})
