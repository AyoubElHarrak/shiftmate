// src/components/BackupSettings.js
//
// Exportar todos los datos a un archivo JSON (para guardarlo donde quieras)
// e importar una copia, que sustituye los datos actuales tras confirmar.

import React, { useContext, useState } from 'react'
import { View, Platform } from 'react-native'
import { Text, Button, Dialog, Portal, Snackbar, useTheme } from 'react-native-paper'
import { font, cardStyle, makeStyles } from '../theme'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { saveFileWeb } from '../utils/webFile'
import * as DocumentPicker from 'expo-document-picker'
import { format, parseISO } from 'date-fns'
import { AppContext } from '../context/AppContext'
import { buildBackup, parseBackup } from '../utils/backup'
import { useT } from '../i18n'

export default function BackupSettings() {
  const styles = useStyles()
  const theme  = useTheme()
  const t = useT()
  const { entries, rawJobs: jobs, settings, absences, payslips, planned, swaps, restoreBackup } = useContext(AppContext)
  const [pending, setPending] = useState(null) // copia leída, pendiente de confirmar
  const [snack, setSnack] = useState('')

  const exportBackup = async () => {
    const json = buildBackup({ entries, jobs, settings, absences, payslips, planned, swaps })
    const name = `shiftmate-copia-${format(new Date(), 'yyyyMMdd-HHmm')}.json`
    try {
      if (Platform.OS === 'web') {
        await saveFileWeb(json, name, 'application/json')
        return
      }
      const file = new File(Paths.cache, name)
      file.create({ overwrite: true })
      await file.write(json)
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: name })
    } catch (err) {
      console.warn('Error exportando copia', err)
      setSnack(t('No se pudo exportar la copia'))
    }
  }

  const importBackup = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true })
      if (res.canceled || !res.assets?.length) return
      const asset = res.assets[0]
      const text = asset.file ? await asset.file.text() : await new File(asset.uri).text()
      const parsed = parseBackup(text)
      if (!parsed.ok) { setSnack(t(parsed.error)); return }
      setPending(parsed.data)
    } catch (err) {
      console.warn('Error importando copia', err)
      setSnack(t('No se pudo leer el archivo'))
    }
  }

  return (
    <View style={styles.section} testID="backup-settings">
      <Text style={styles.title} accessibilityRole="header">{t('Copia de seguridad')}</Text>
      <Text style={styles.hint}>
        {t('Tus datos solo están en este teléfono. Exporta una copia de vez en cuando y guárdala (iCloud, Drive, correo…) para no perderlos si cambias de móvil.')}
      </Text>
      <View style={styles.row}>
        <Button mode="outlined" icon="export" onPress={exportBackup} style={styles.btn}>{t('Exportar copia')}</Button>
        <Button mode="outlined" icon="import" onPress={importBackup} style={styles.btn}>{t('Importar copia')}</Button>
      </View>

      <Portal>
        <Dialog visible={!!pending} onDismiss={() => setPending(null)}>
          <Dialog.Title>{t('Importar copia')}</Dialog.Title>
          <Dialog.Content>
            <Text testID="backup-confirm">
              {pending && t('La copia{date} tiene {shifts} turnos y {jobs} perfiles. Sustituirá los datos actuales ({curShifts} turnos y {curJobs} perfiles). Esto no se puede deshacer.', {
                date: pending.exportedAt ? t(' del {d}', { d: format(parseISO(pending.exportedAt), 'dd/MM/yyyy HH:mm') }) : '',
                shifts: pending.entries.length, jobs: pending.jobs.length, curShifts: entries.length, curJobs: jobs.length
              })}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setPending(null)}>{t('Cancelar')}</Button>
            <Button textColor={theme.colors.error} onPress={() => {
              restoreBackup(pending)
              setSnack(t('Copia importada: {n} turnos', { n: pending.entries.length }))
              setPending(null)
            }}>{t('Sustituir')}</Button>
          </Dialog.Actions>
        </Dialog>
        <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={3500}>{snack}</Snackbar>
      </Portal>
    </View>
  )
}

const useStyles = makeStyles(t => ({
  section: { ...cardStyle(t), padding: 16, marginTop: 16 },
  title:   { fontFamily: font.semibold, fontSize: 17, color: t.colors.onSurface, marginBottom: 4 },
  hint:    { fontFamily: font.regular, color: t.colors.muted, fontSize: 13, lineHeight: 18, marginBottom: 12 },
  row:     { flexDirection: 'row', flexWrap: 'wrap' },
  btn:     { marginRight: 8, marginBottom: 8, borderRadius: 12 }
}))
