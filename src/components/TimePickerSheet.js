// src/components/TimePickerSheet.js
//
// Selector de hora nativo: rueda del iPhone dentro de un diálogo, reloj del
// sistema en Android y el selector de hora del navegador en web.

import React, { useEffect, useState } from 'react'
import { Platform } from 'react-native'
import { Button, Dialog, Portal, useTheme } from 'react-native-paper'
import { t, getLanguage } from '../i18n'
import DateTimePicker from '@react-native-community/datetimepicker'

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
    // Web (p. ej. la app añadida a la pantalla de inicio del iPhone): un
    // <input type="time"> del navegador. En Safari del iPhone abre la misma
    // rueda de horas del sistema; en el ordenador, un campo hh:mm.
    const pad = n => String(n).padStart(2, '0')
    const text = `${pad(value.getHours())}:${pad(value.getMinutes())}`
    return (
      <Portal>
        <Dialog visible={visible} onDismiss={onDismiss}>
          <Dialog.Title>{label}</Dialog.Title>
          <Dialog.Content style={{ alignItems: 'center' }}>
            {React.createElement('input', {
              type: 'time',
              step: 60,
              value: text,
              'aria-label': label,
              'data-testid': 'time-picker',
              onChange: e => {
                const [h, m] = (e.target.value || '').split(':').map(Number)
                if (Number.isFinite(h) && Number.isFinite(m)) setValue(toDate(h, m))
              },
              style: {
                fontSize: 34,
                fontFamily: '-apple-system, system-ui, sans-serif',
                fontWeight: 600,
                textAlign: 'center',
                padding: '10px 16px',
                minWidth: 170,
                borderRadius: 14,
                border: `1px solid ${theme.colors.outlineVariant}`,
                background: theme.colors.surfaceVariant,
                color: theme.colors.onSurface,
                colorScheme: theme.dark ? 'dark' : 'light'
              }
            })}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={onDismiss}>{t('Cancelar')}</Button>
            <Button onPress={() => onConfirm({ hours: value.getHours(), minutes: value.getMinutes() })}>{t('Aceptar')}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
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
            locale={{ en: 'en-GB', ca: 'ca-ES' }[getLanguage()] || 'es-ES'}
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
          <Button onPress={onDismiss}>{t('Cancelar')}</Button>
          <Button onPress={() => onConfirm({ hours: value.getHours(), minutes: value.getMinutes() })}>{t('Aceptar')}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  )
}
