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
import { AppContext } from '../context/AppContext'
import { REGIONS, regionName } from '../utils/holidays'
import { useT, dayLong, getLanguage } from '../i18n'

const fmtDate = d => `${dayLong(parseISO(d))} ${d.slice(0, 4)}`

export default function HolidaySettings() {
  const styles = useStyles()
  const theme  = useTheme()
  const t = useT()
  const { settings, setRegion, addCustomHoliday, removeCustomHoliday, holidayList } = useContext(AppContext)
  const [regionOpen, setRegionOpen] = useState(false)
  const [newHoliday, setNewHoliday] = useState(null) // { date, name } mientras se añade
  const [pickDate, setPickDate]     = useState(false)
  const [error, setError]           = useState('')

  const year = new Date().getFullYear()
  const thisYear = useMemo(() => holidayList.filter(h => h.date.startsWith(String(year))), [holidayList, year])
  const hasDownloaded = thisYear.some(h => h.kind !== 'local')

  const saveHoliday = () => {
    if (!newHoliday?.date) { setError(t('Elige la fecha.')); return }
    if (newHoliday.original && newHoliday.original !== newHoliday.date) removeCustomHoliday(newHoliday.original)
    addCustomHoliday({ date: newHoliday.date, name: newHoliday.name.trim() || t('Festivo local') })
    setNewHoliday(null)
  }

  return (
    <View style={styles.section} testID="holiday-settings">
      <Text style={styles.title} accessibilityRole="header">{t('Festivos')}</Text>
      <Text style={styles.hint}>
        {t('Las horas en festivo cobran el plus de festivos. Los nacionales y autonómicos se descargan solos; los locales de tu municipio añádelos a mano.')}
      </Text>

      <List.Item
        title={t('Comunidad autónoma')}
        description={regionName(settings.region) || t('Ninguna (solo festivos nacionales)')}
        left={p => <List.Icon {...p} icon="map-marker-outline" color={theme.colors.primary} />}
        onPress={() => setRegionOpen(true)}
        style={styles.item}
      />

      <Text style={styles.subTitle}>{t('Festivos locales')}</Text>
      {settings.customHolidays.length === 0 && <Text style={styles.hint}>{t('No has añadido ninguno.')}</Text>}
      {settings.customHolidays.map(h => (
        <List.Item
          key={h.date}
          testID="custom-holiday"
          title={h.name}
          description={fmtDate(h.date)}
          style={styles.item}
          onPress={() => { setError(''); setNewHoliday({ date: h.date, name: h.name, original: h.date }) }}
          right={() => (
            <IconButton icon="delete" accessibilityLabel={t('Eliminar festivo {name}', { name: h.name })}
              onPress={() => removeCustomHoliday(h.date)} />
          )}
        />
      ))}
      <Button mode="outlined" icon="plus" style={styles.addBtn}
        onPress={() => { setError(''); setNewHoliday({ date: null, name: '' }) }}>
        {t('Añadir festivo local')}
      </Button>

      <List.Accordion title={t('Festivos que se aplican en {year} ({n})', { year, n: thisYear.length })} testID="holiday-list"
        style={styles.item}>
        {!hasDownloaded && (
          <Text style={[styles.hint, styles.pad]}>
            {t('Aún no se han descargado los festivos de {year}. Se descargarán cuando haya conexión.', { year })}
          </Text>
        )}
        {thisYear.map(h => (
          <List.Item key={h.date} title={h.name} description={`${fmtDate(h.date)} · ${t(h.kind)}`} />
        ))}
      </List.Accordion>

      <Portal>
        <Dialog visible={regionOpen} onDismiss={() => setRegionOpen(false)} style={styles.dialog}>
          <Dialog.Title>{t('Comunidad autónoma')}</Dialog.Title>
          <Dialog.ScrollArea>
            <ScrollView>
              <RadioButton.Group value={settings.region || ''} onValueChange={v => { setRegion(v || null); setRegionOpen(false) }}>
                <RadioButton.Item label={t('Ninguna (solo nacionales)')} value="" />
                {REGIONS.map(r => <RadioButton.Item key={r.code} label={r.name} value={r.code} />)}
              </RadioButton.Group>
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setRegionOpen(false)}>{t('Cerrar')}</Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={!!newHoliday && !pickDate} onDismiss={() => setNewHoliday(null)}>
          <Dialog.Title>{t('Festivo local')}</Dialog.Title>
          <Dialog.Content>
            <Button mode="outlined" icon="calendar" onPress={() => setPickDate(true)} style={styles.addBtn}>
              {newHoliday?.date ? fmtDate(newHoliday.date) : t('Elegir fecha')}
            </Button>
            <TextInput
              mode="outlined"
              label={t('Nombre (opcional)')}
              accessibilityLabel={t('Nombre del festivo')}
              value={newHoliday?.name || ''}
              onChangeText={name => setNewHoliday(h => ({ ...h, name }))}
            />
            {!!error && <HelperText type="error" visible>{error}</HelperText>}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setNewHoliday(null)}>{t('Cancelar')}</Button>
            <Button onPress={saveHoliday}>{t('Guardar')}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <DatePickerModal
        locale={getLanguage()}
        mode="single"
        visible={pickDate}
        date={newHoliday?.date ? parseISO(newHoliday.date) : undefined}
        onDismiss={() => setPickDate(false)}
        onConfirm={({ date }) => {
          setPickDate(false)
          if (date) { setError(''); setNewHoliday(h => ({ ...h, date: format(date, 'yyyy-MM-dd') })) }
        }}
        saveLabel={t('Aceptar')}
        label={t('Fecha del festivo')}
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
