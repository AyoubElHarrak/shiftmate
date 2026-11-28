// src/components/ReminderSettings.js
//
// Ajustes del aviso para fichar (dentro de la app, sin notificaciones).

import React, { useContext } from 'react'
import { View } from 'react-native'
import { Text, Switch, Chip } from 'react-native-paper'
import { AppContext } from '../context/AppContext'
import { reminderConfig, REMINDER_MINUTES } from '../utils/reminders'
import { font, cardStyle, makeStyles } from '../theme'
import { useT } from '../i18n'

export default function ReminderSettings() {
  const styles = useStyles()
  const t = useT()
  const { settings, setReminderConfig } = useContext(AppContext)
  const cfg = reminderConfig(settings)

  return (
    <View style={styles.section} testID="reminder-settings">
      <View style={styles.row}>
        <Text style={styles.title} accessibilityRole="header">{t('Aviso para fichar')}</Text>
        <Switch value={cfg.enabled} accessibilityLabel={t('Aviso para fichar')}
          onValueChange={enabled => setReminderConfig({ ...cfg, enabled })} />
      </View>
      <Text style={styles.hint}>
        {t('Con tus turnos planificados, te avisa en Calendario y Fichar antes de entrar y si se te olvida fichar la salida. Solo se ve con la app abierta: no envía notificaciones.')}
      </Text>
      {cfg.enabled && (
        <View style={styles.chips}>
          {REMINDER_MINUTES.map(m => (
            <Chip key={m} compact selected={cfg.minutesBefore === m} showSelectedOverlay style={styles.chip}
              onPress={() => setReminderConfig({ ...cfg, minutesBefore: m })}>
              {t('{m} min antes', { m })}
            </Chip>
          ))}
        </View>
      )}
    </View>
  )
}

const useStyles = makeStyles(t => ({
  section: { ...cardStyle(t), padding: 16, marginTop: 16 },
  row:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title:   { fontFamily: font.semibold, fontSize: 17, color: t.colors.onSurface },
  hint:    { fontFamily: font.regular, color: t.colors.muted, fontSize: 13, lineHeight: 18, marginTop: 6, marginBottom: 10 },
  chips:   { flexDirection: 'row', flexWrap: 'wrap' },
  chip:    { marginRight: 8, marginBottom: 8 }
}))
