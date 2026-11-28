// src/components/HolidaySettings.js
//
// Configuración de festivos: comunidad autónoma, festivos locales y lista de
// los festivos que se aplican este año.

import React, { useContext, useMemo, useState } from 'react'
import { View, ScrollView } from 'react-native'
import {
  Text, Button, List, IconButton, Dialog, Portal, RadioButton, TextInput, HelperText, useTheme
} from 'react-native-paper'
import { font, cardStyle, makeStyles } from '../theme'
import { DatePickerModal } from 'react-native-paper-dates'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { AppContext } from '../context/AppContext'
import { REGIONS, regionName } from '../utils/holidays'

const fmtDate = d => format(parseISO(d), "EEE d 'de' MMMM yyyy", { locale: es })

export default function HolidaySettings() {
  const styles = useStyles()
  const theme  = useTheme()
  const { settings, setRegion, addCustomHoliday, removeCustomHoliday, holidayList } = useContext(AppContext)
  const [regionOpen, setRegionOpen] = useState(false)
  const [newHoliday, setNewHoliday] = useState(null) // { date, name } mientras se añade
  const [pickDate, setPickDate]     = useState(false)
  const [error, setError]           = useState('')

  const year = new Date().getFullYear()
  const thisYear = useMemo(() => holidayList.filter(h => h.date.startsWith(String(year))), [holidayList, year])
  const hasDownloaded = thisYear.some(h => h.kind !== 'local')

  const saveHoliday = () => {
    if (!newHoliday?.date) { setError('Elige la fecha.'); return }
    if (newHoliday.original && newHoliday.original !== newHoliday.date) removeCustomHoliday(newHoliday.original)
    addCustomHoliday({ date: newHoliday.date, name: newHoliday.name.trim() || 'Festivo local' })
    setNewHoliday(null)
  }

  return (
    <View style={styles.section} testID="holiday-settings">
      <Text style={styles.title}>Festivos</Text>
      <Text style={styles.hint}>
        Las horas en festivo cobran el plus de festivos. Los nacionales y autonómicos se descargan
        solos; los locales de tu municipio añádelos a mano.
      </Text>

      <List.Item
        title="Comunidad autónoma"
        description={regionName(settings.region) || 'Ninguna (solo festivos nacionales)'}
        left={p => <List.Icon {...p} icon="map-marker-outline" color={theme.colors.primary} />}
        onPress={() => setRegionOpen(true)}
        style={styles.item}
      />

      <Text style={styles.subTitle}>Festivos locales</Text>
      {settings.customHolidays.length === 0 && <Text style={styles.hint}>No has añadido ninguno.</Text>}
      {settings.customHolidays.map(h => (
        <List.Item
          key={h.date}
          testID="custom-holiday"
          title={h.name}
          description={fmtDate(h.date)}
          style={styles.item}
          onPress={() => { setError(''); setNewHoliday({ date: h.date, name: h.name, original: h.date }) }}
          right={() => (
            <IconButton icon="delete" accessibilityLabel={`Eliminar festivo ${h.name}`}
              onPress={() => removeCustomHoliday(h.date)} />
          )}
        />
      ))}
      <Button mode="outlined" icon="plus" style={styles.addBtn}
        onPress={() => { setError(''); setNewHoliday({ date: null, name: '' }) }}>
        Añadir festivo local
      </Button>

      <List.Accordion title={`Festivos que se aplican en ${year} (${thisYear.length})`} testID="holiday-list"
        style={styles.item}>
        {!hasDownloaded && (
          <Text style={[styles.hint, styles.pad]}>
            Aún no se han descargado los festivos de {year}. Se descargarán cuando haya conexión.
          </Text>
        )}
        {thisYear.map(h => (
          <List.Item key={h.date} title={h.name} description={`${fmtDate(h.date)} · ${h.kind}`} />
        ))}
      </List.Accordion>

      <Portal>
        <Dialog visible={regionOpen} onDismiss={() => setRegionOpen(false)} style={styles.dialog}>
          <Dialog.Title>Comunidad autónoma</Dialog.Title>
          <Dialog.ScrollArea>
            <ScrollView>
              <RadioButton.Group value={settings.region || ''} onValueChange={v => { setRegion(v || null); setRegionOpen(false) }}>
                <RadioButton.Item label="Ninguna (solo nacionales)" value="" />
                {REGIONS.map(r => <RadioButton.Item key={r.code} label={r.name} value={r.code} />)}
              </RadioButton.Group>
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setRegionOpen(false)}>Cerrar</Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={!!newHoliday && !pickDate} onDismiss={() => setNewHoliday(null)}>
          <Dialog.Title>Festivo local</Dialog.Title>
          <Dialog.Content>
            <Button mode="outlined" icon="calendar" onPress={() => setPickDate(true)} style={styles.addBtn}>
              {newHoliday?.date ? fmtDate(newHoliday.date) : 'Elegir fecha'}
            </Button>
            <TextInput
              mode="outlined"
              label="Nombre (opcional)"
              accessibilityLabel="Nombre del festivo"
              value={newHoliday?.name || ''}
              onChangeText={name => setNewHoliday(h => ({ ...h, name }))}
            />
            {!!error && <HelperText type="error" visible>{error}</HelperText>}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setNewHoliday(null)}>Cancelar</Button>
            <Button onPress={saveHoliday}>Guardar</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <DatePickerModal
        locale="es"
        mode="single"
        visible={pickDate}
        date={newHoliday?.date ? parseISO(newHoliday.date) : undefined}
        onDismiss={() => setPickDate(false)}
        onConfirm={({ date }) => {
          setPickDate(false)
          if (date) { setError(''); setNewHoliday(h => ({ ...h, date: format(date, 'yyyy-MM-dd') })) }
        }}
        saveLabel="Aceptar"
        label="Fecha del festivo"
      />
    </View>
  )
}

const useStyles = makeStyles(t => ({
  section:  { ...cardStyle(t), padding: 16, marginTop: 16 },
  title:    { fontFamily: font.semibold, fontSize: 17, color: t.colors.onSurface, marginBottom: 4 },
  subTitle: { fontFamily: font.semibold, fontSize: 14, color: t.colors.onSurface, marginTop: 12, marginBottom: 6 },
  hint:     { fontFamily: font.regular, color: t.colors.muted, fontSize: 13, lineHeight: 18, marginBottom: 8 },
  pad:      { paddingHorizontal: 16 },
  item:     { backgroundColor: t.colors.surfaceVariant, borderRadius: 12, marginBottom: 6 },
  addBtn:   { alignSelf: 'flex-start', marginVertical: 8, borderRadius: 12 },
  dialog:   { maxHeight: '80%' }
}))
