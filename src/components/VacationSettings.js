// src/components/VacationSettings.js
//
// Días de vacaciones al año y si se cuentan como laborables o naturales.
// (También se puede cambiar tocando el saldo en el Calendario.)

import React, { useContext, useEffect, useState } from 'react'
import { View } from 'react-native'
import { Text, TextInput, SegmentedButtons, Button, HelperText } from 'react-native-paper'
import { AppContext } from '../context/AppContext'
import { vacationConfig } from '../utils/absences'
import { font, cardStyle, makeStyles } from '../theme'
import { useT } from '../i18n'

export default function VacationSettings() {
  const styles = useStyles()
  const t = useT()
  const { settings, setVacationConfig } = useContext(AppContext)
  const current = vacationConfig(settings)
  const [mode, setMode] = useState(current.mode)
  const [allowance, setAllowance] = useState(String(current.allowance))
  useEffect(() => { setMode(current.mode); setAllowance(String(current.allowance)) }, [current.mode, current.allowance])
  const dirty = mode !== current.mode || String(current.allowance) !== allowance

  return (
    <View style={styles.section} testID="vacation-settings">
      <Text style={styles.title} accessibilityRole="header">{t('Vacaciones')}</Text>
      <SegmentedButtons
        value={mode}
        onValueChange={m => {
          setMode(m)
          if (allowance === '22' && m === 'natural') setAllowance('30')
          if (allowance === '30' && m === 'working') setAllowance('22')
        }}
        buttons={[{ value: 'working', label: t('Laborables') }, { value: 'natural', label: t('Naturales') }]}
        style={styles.segmented}
      />
      <TextInput mode="outlined" label={t('Días de vacaciones al año')} accessibilityLabel={t('Días de vacaciones al año')}
        keyboardType="number-pad" value={allowance}
        onChangeText={t => setAllowance(t.replace(/[^0-9]/g, '').slice(0, 3))} />
      <HelperText type="info" visible>
        {mode === 'natural'
          ? t('Cuentan todos los días marcados (lo habitual son 30 al año).')
          : t('No cuentan sábados, domingos ni festivos (lo habitual son 22 al año).')}
      </HelperText>
      {dirty && (
        <Button mode="contained-tonal" style={styles.btn}
          onPress={() => setVacationConfig({ allowance: Number(allowance) || 0, mode })}>
          {t('Guardar')}
        </Button>
      )}
    </View>
  )
}

const useStyles = makeStyles(t => ({
  section:   { ...cardStyle(t), padding: 16, marginTop: 16 },
  title:     { fontFamily: font.semibold, fontSize: 17, color: t.colors.onSurface, marginBottom: 10 },
  segmented: { marginBottom: 12 },
  btn:       { alignSelf: 'flex-end', borderRadius: 12 }
}))
