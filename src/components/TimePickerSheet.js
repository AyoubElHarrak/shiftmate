// src/components/TimePickerSheet.js
//
// Selector de hora nativo: rueda del iPhone dentro de un diálogo, reloj del
// sistema en Android. En web (sin selector nativo) se usa el de paper-dates.

import React, { useEffect, useState } from 'react'
import { Platform } from 'react-native'
import { Button, Dialog, Portal, useTheme } from 'react-native-paper'
import DateTimePicker from '@react-native-community/datetimepicker'
import { TimePickerModal } from 'react-native-paper-dates'

const toDate = (hours, minutes) => {
  const d = new Date()
  d.setHours(hours, minutes, 0, 0)
  return d
}

export default function TimePickerSheet({ visible, label, hours, minutes, onDismiss, onConfirm }) {
  const theme = useTheme()
  const [value, setValue] = useState(() => toDate(hours, minutes))

  // Cada vez que se abre, empieza en la hora que ya tenía el campo
  useEffect(() => {
    if (visible) setValue(toDate(hours, minutes))
  }, [visible, hours, minutes])

  if (Platform.OS === 'web') {
    return (
      <TimePickerModal
        visible={visible}
        locale="es"
        use24HourClock
        label={label}
        cancelLabel="Cancelar"
        confirmLabel="Aceptar"
        hours={hours}
        minutes={minutes}
        onDismiss={onDismiss}
        onConfirm={onConfirm}
      />
    )
  }

  if (Platform.OS === 'android') {
    if (!visible) return null
    return (
      <DateTimePicker
        mode="time"
        is24Hour
        value={value}
        onChange={(event, date) => {
          if (event.type === 'set' && date) onConfirm({ hours: date.getHours(), minutes: date.getMinutes() })
          else onDismiss()
        }}
      />
    )
  }

  // iOS: rueda en un diálogo con Cancelar / Aceptar
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss}>
        <Dialog.Title>{label}</Dialog.Title>
        <Dialog.Content style={{ alignItems: 'center' }}>
          <DateTimePicker
            testID="time-picker"
            mode="time"
            display="spinner"
            locale="es-ES"
            is24Hour
            minuteInterval={1}
            value={value}
            themeVariant={theme.dark ? 'dark' : 'light'}
            textColor={theme.colors.onSurface}
            onChange={(_, date) => date && setValue(date)}
            style={{ alignSelf: 'stretch' }}
          />
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Cancelar</Button>
          <Button onPress={() => onConfirm({ hours: value.getHours(), minutes: value.getMinutes() })}>Aceptar</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  )
}
