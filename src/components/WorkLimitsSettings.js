// src/components/WorkLimitsSettings.js
//
// Configurar → «Control de jornada»: activar los avisos y cambiar el máximo
// de horas al día y el descanso mínimo si tu convenio dice otra cosa.

import React, { useContext, useEffect, useState } from 'react'
import { View } from 'react-native'
import { Text, TextInput, Switch, Button } from 'react-native-paper'
import { AppContext } from '../context/AppContext'
import { workLimits } from '../utils/workLimits'
import { font, cardStyle, makeStyles } from '../theme'
import { useT } from '../i18n'

const decimal = v => v.replace(',', '.').replace(/[^0-9.]/g, '').slice(0, 5)

export default function WorkLimitsSettings() {
  const styles = useStyles()
  const t = useT()
  const { settings, setWorkLimits } = useContext(AppContext)
  const cur = workLimits(settings)
  const [maxDaily, setMaxDaily] = useState(String(cur.maxDaily))
  const [minRest, setMinRest] = useState(String(cur.minRest))
  useEffect(() => { setMaxDaily(String(cur.maxDaily)); setMinRest(String(cur.minRest)) }, [cur.maxDaily, cur.minRest])
  const dirty = String(cur.maxDaily) !== maxDaily || String(cur.minRest) !== minRest

  return (
    <View style={styles.section} testID="work-limits-settings">
      <View style={styles.row}>
        <Text style={styles.title} accessibilityRole="header">{t('Control de jornada')}</Text>
        <Switch value={cur.enabled} accessibilityLabel={t('Avisos de jornada y descanso')}
          onValueChange={enabled => setWorkLimits({ ...settings.workLimits, enabled })} />
      </View>
      <Text style={styles.hint}>{t('Avisa si trabajas más horas de las permitidas, descansas menos de lo mínimo entre turnos o encadenas más de 6 días.')}</Text>
      {cur.enabled && (
        <>
          <View style={styles.row}>
            <TextInput mode="outlined" label={t('Máximo al día (h)')} accessibilityLabel={t('Máximo de horas al día')}
              keyboardType="numeric" value={maxDaily} onChangeText={v => setMaxDaily(decimal(v))} style={[styles.input, styles.gap]} />
            <TextInput mode="outlined" label={t('Descanso mínimo (h)')} accessibilityLabel={t('Descanso mínimo entre jornadas')}
              keyboardType="numeric" value={minRest} onChangeText={v => setMinRest(decimal(v))} style={styles.input} />
          </View>
          <Text style={styles.hint}>{t('Por ley: 9 horas al día y 12 de descanso, salvo que tu convenio diga otra cosa.')}</Text>
          {dirty && (
            <Button mode="contained-tonal" style={styles.btn}
              onPress={() => setWorkLimits({ ...settings.workLimits, enabled: true, maxDaily: Number(maxDaily) || 9, minRest: Number(minRest) || 12 })}>
              {t('Guardar')}
            </Button>
          )}
        </>
      )}
    </View>
  )
}

const useStyles = makeStyles(t => ({
  section: { ...cardStyle(t), padding: 16, marginTop: 16 },
  row:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title:   { fontFamily: font.semibold, fontSize: 17, color: t.colors.onSurface, flex: 1 },
  hint:    { fontFamily: font.regular, color: t.colors.muted, fontSize: 13, marginVertical: 6 },
  input:   { flex: 1, backgroundColor: t.colors.surface },
  gap:     { marginRight: 8 },
  btn:     { alignSelf: 'flex-end', borderRadius: 12 }
}))
