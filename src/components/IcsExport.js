// src/components/IcsExport.js
//
// Calendario → botón de exportar: guarda los turnos en un archivo .ics para
// verlos en el calendario del iPhone (o de Google, Outlook…).
// Ver src/utils/ics.js.

import React, { useContext, useMemo, useState } from 'react'
import { View, Platform } from 'react-native'
import { Dialog, Portal, Button, Text, SegmentedButtons, Switch } from 'react-native-paper'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { AppContext } from '../context/AppContext'
import { shiftsForIcs, buildIcs } from '../utils/ics'
import { saveFileWeb } from '../utils/webFile'
import { useT, monthYear, fmt, capitalize } from '../i18n'
import { font, makeStyles } from '../theme'

const NAME = 'shiftmate-turnos.ics'

export default function IcsExport({ visible, onDismiss, month, onDone }) {
  const styles = useStyles()
  const t = useT()
  const { entries = [], planned = [], jobs = [] } = useContext(AppContext)
  const [range, setRange] = useState('next')
  const [withPlanned, setWithPlanned] = useState(true)

  const shifts = useMemo(
    () => shiftsForIcs({ entries, planned, range, month, includePlanned: withPlanned }),
    [entries, planned, range, month, withPlanned]
  )
  const ics = () => buildIcs(shifts, jobs, { labels: { shift: t('Turno'), planned: t('planificado'), calendar: 'ShiftMate' } })

  const share = async () => {
    try {
      if (Platform.OS === 'web') {
        await saveFileWeb(ics(), NAME, 'text/calendar')
      } else {
        const file = new File(Paths.cache, NAME)
        file.create({ overwrite: true })
        await file.write(ics())
        await Sharing.shareAsync(file.uri, { mimeType: 'text/calendar', UTI: 'com.apple.ical.ics', dialogTitle: NAME })
      }
      onDismiss()
    } catch (err) {
      console.warn('Error exportando .ics', err)
      onDone?.(t('No se pudo exportar el calendario'))
    }
  }

  // En Safari del iPhone, abrir el .ics muestra «Añadir todo al calendario»
  const openWeb = () => {
    window.location.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(ics())}`
    onDismiss()
  }

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} testID="ics-export">
        <Dialog.Title>{t('Exportar al calendario')}</Dialog.Title>
        <Dialog.Content>
          <Text style={styles.hint}>{t('Crea un archivo .ics con tus turnos para verlos en el calendario del teléfono. Si lo vuelves a exportar, se actualizan en vez de duplicarse.')}</Text>
          <SegmentedButtons
            value={range}
            onValueChange={setRange}
            buttons={[
              { value: 'month', label: capitalize(fmt(month, 'LLLL')), accessibilityLabel: monthYear(month), labelStyle: styles.segLabel },
              { value: 'next', label: t('3 meses'), accessibilityLabel: t('Próximos 3 meses'), labelStyle: styles.segLabel },
              { value: 'all', label: t('Todos'), labelStyle: styles.segLabel }
            ]}
            style={styles.segmented}
          />
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>{t('Incluir los turnos planificados')}</Text>
            <Switch value={withPlanned} onValueChange={setWithPlanned} accessibilityLabel={t('Incluir los turnos planificados')} />
          </View>
          <Text style={styles.count} testID="ics-count">
            {shifts.length === 1 ? t('1 turno') : t('{n} turnos', { n: shifts.length })}
          </Text>
        </Dialog.Content>
        <Dialog.Actions style={styles.actions}>
          <Button onPress={onDismiss}>{t('Cancelar')}</Button>
          {Platform.OS === 'web' && (
            <Button disabled={!shifts.length} onPress={openWeb}>{t('Abrir en Calendario')}</Button>
          )}
          <Button mode="contained" icon="calendar-export" disabled={!shifts.length} onPress={share}>{t('Compartir .ics')}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  )
}

const useStyles = makeStyles(th => ({
  hint:        { fontFamily: font.regular, color: th.colors.muted, fontSize: 13, marginBottom: 12 },
  segmented:   { marginBottom: 8 },
  segLabel:    { fontSize: 12 },
  switchRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 6 },
  switchLabel: { flex: 1, fontFamily: font.regular, color: th.colors.onSurface, marginRight: 8 },
  count:       { fontFamily: font.semibold, color: th.colors.onSurface, marginTop: 4 },
  actions:     { flexWrap: 'wrap' }
}))
