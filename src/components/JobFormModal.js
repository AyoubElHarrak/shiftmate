// src/components/JobFormModal.js

import React from 'react'
import { View, StyleSheet } from 'react-native'
import { Modal, TextInput, Button } from 'react-native-paper'
import { Formik } from 'formik'
import * as Yup from 'yup'

const JobSchema = Yup.object().shape({
  name:        Yup.string().required('Nombre es obligatorio'),
  baseRate:    Yup.number().min(0, '≥ 0').required(),
  extras: Yup.object().shape({
    nocturnidad: Yup.number().min(0, '≥ 0'),
    festivo:     Yup.number().min(0, '≥ 0'),
    // ...otros extras dinámicos si los hay
  }),
  weeklyLimit: Yup.number().min(0, '≥ 0').required()
})

export default function JobFormModal({ visible, initialValues, onDismiss, onSubmit }) {
  return (
    <Modal visible={visible} onDismiss={onDismiss} contentContainerStyle={styles.modal}>
      <Formik
        initialValues={
          initialValues || {
            name: '',
            baseRate: '',
            extras: { nocturnidad: '', festivo: '' },
            weeklyLimit: ''
          }
        }
        validationSchema={JobSchema}
        onSubmit={values => onSubmit({
          ...values,
          baseRate:    Number(values.baseRate),
          weeklyLimit: Number(values.weeklyLimit),
          extras:      {
            nocturnidad: Number(values.extras.nocturnidad) || 0,
            festivo:     Number(values.extras.festivo)     || 0
          }
        })}
      >
        {({ handleChange, handleSubmit, values, errors, touched }) => (
          <View>
            <TextInput
              label="Nombre del trabajo"
              value={values.name}
              onChangeText={handleChange('name')}
              error={touched.name && !!errors.name}
            />
            <TextInput
              label="Tarifa base (€/h)"
              keyboardType="numeric"
              value={values.baseRate}
              onChangeText={handleChange('baseRate')}
              error={touched.baseRate && !!errors.baseRate}
            />
            <TextInput
              label="Nocturnidad (€/h o %)"
              keyboardType="numeric"
              value={values.extras.nocturnidad}
              onChangeText={handleChange('extras.nocturnidad')}
              error={touched.extras?.nocturnidad && !!errors.extras?.nocturnidad}
            />
            <TextInput
              label="Festivo (€/h o %)"
              keyboardType="numeric"
              value={values.extras.festivo}
              onChangeText={handleChange('extras.festivo')}
              error={touched.extras?.festivo && !!errors.extras?.festivo}
            />
            <TextInput
              label="Límite semanal (h)"
              keyboardType="numeric"
              value={values.weeklyLimit}
              onChangeText={handleChange('weeklyLimit')}
              error={touched.weeklyLimit && !!errors.weeklyLimit}
            />

            <Button mode="contained" onPress={handleSubmit} style={{ marginTop: 16 }}>
              Guardar
            </Button>
          </View>
        )}
      </Formik>
    </Modal>
  )
}

const styles = StyleSheet.create({
  modal: {
    backgroundColor: 'white',
    margin:          20,
    padding:         20,
    borderRadius:    8
  }
})
