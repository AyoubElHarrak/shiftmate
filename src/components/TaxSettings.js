// src/components/TaxSettings.js
//
// Configurar → «Tus datos para el IRPF»: situación familiar, hijos,
// ascendientes, discapacidad, contrato e hipoteca. Con ellos se calcula el %
// de retención de los perfiles que tienen el IRPF en «Calcularlo».
// Todo se queda en el teléfono. Ver src/utils/irpf.js.

import React, { useContext, useEffect, useState } from 'react'
import { View } from 'react-native'
import { Text, TextInput, SegmentedButtons, Button, RadioButton, Switch, IconButton } from 'react-native-paper'
import { AppContext } from '../context/AppContext'
import { taxProfile } from '../utils/irpf'
import { font, cardStyle, makeStyles } from '../theme'
import { useT, dec } from '../i18n'

const yearText = v => v.replace(/[^0-9]/g, '').slice(0, 4)
const toForm = p => ({
  situation: String(p.situation),
  birthYear: p.birthYear ? String(p.birthYear) : '',
  disability: p.disability,
  assistance: p.assistance,
  children: p.children.map(c => (c.birthYear ? String(c.birthYear) : '')),
  childrenFull: p.childrenFull,
  ascendants65: p.ascendants65,
  ascendants75: p.ascendants75,
  contract: p.contract,
  mortgage: p.mortgage
})
const fromForm = f => ({
  situation: Number(f.situation),
  birthYear: Number(f.birthYear) || null,
  disability: f.disability,
  assistance: f.disability !== 'none' && f.assistance,
  children: f.children.map(y => ({ birthYear: Number(y) || null })),
  childrenFull: f.childrenFull,
  ascendants65: f.ascendants65,
  ascendants75: f.ascendants75,
  contract: f.contract,
  mortgage: f.mortgage
})

function Stepper({ label, value, onChange, max = 10 }) {
  const styles = useStyles()
  const t = useT()
  return (
    <View style={styles.stepRow}>
      <Text style={styles.stepLabel}>{label}</Text>
      <IconButton icon="minus" size={18} mode="outlined" disabled={value <= 0}
        accessibilityLabel={t('Menos: {what}', { what: label })} onPress={() => onChange(Math.max(0, value - 1))} />
      <Text style={styles.stepValue} accessibilityLabel={`${label}: ${value}`}>{value}</Text>
      <IconButton icon="plus" size={18} mode="outlined" disabled={value >= max}
        accessibilityLabel={t('Más: {what}', { what: label })} onPress={() => onChange(Math.min(max, value + 1))} />
    </View>
  )
}

export default function TaxSettings() {
  const styles = useStyles()
  const t = useT()
  const { settings, setTaxProfile, jobs = [] } = useContext(AppContext)
  const saved = taxProfile(settings)
  const [form, setForm] = useState(() => toForm(saved))
  const savedKey = JSON.stringify(settings.taxProfile || null)
  useEffect(() => { setForm(toForm(taxProfile(settings))) }, [savedKey])
  const dirty = JSON.stringify(fromForm(form)) !== JSON.stringify(fromForm(toForm(saved))) || !saved.saved
  const set = patch => setForm(f => ({ ...f, ...patch }))
  const autoJobs = jobs.filter(j => j.irpfAuto)

  const setChildren = n => set({ children: Array.from({ length: n }, (_, i) => form.children[i] || '') })

  return (
    <View style={styles.section} testID="tax-settings">
      <Text style={styles.title} accessibilityRole="header">{t('Tus datos para el IRPF')}</Text>
      <Text style={styles.hint}>{t('Sirven para calcular el % de IRPF que te deberían retener, con el método de Hacienda. Se quedan solo en este teléfono.')}</Text>

      <Text style={styles.label}>{t('Situación familiar')}</Text>
      <RadioButton.Group value={form.situation} onValueChange={situation => set({ situation })}>
        <RadioButton.Item value="3" label={t('La mayoría: soltero/a sin hijos, o casado/a y tu pareja gana más de 1.500 € al año')} labelStyle={styles.radio} style={styles.radioItem} position="leading" />
        <RadioButton.Item value="2" label={t('Casado/a y tu pareja gana menos de 1.500 € al año')} labelStyle={styles.radio} style={styles.radioItem} position="leading" />
        <RadioButton.Item value="1" label={t('Sin pareja y con hijos que viven solo contigo')} labelStyle={styles.radio} style={styles.radioItem} position="leading" />
      </RadioButton.Group>

      <TextInput mode="outlined" label={t('Año de nacimiento')} accessibilityLabel={t('Año de nacimiento')}
        keyboardType="number-pad" value={form.birthYear} onChangeText={v => set({ birthYear: yearText(v) })} style={styles.input} />

      <Text style={styles.label}>{t('Contrato')}</Text>
      <SegmentedButtons value={form.contract} onValueChange={contract => set({ contract })} style={styles.segmented}
        buttons={[{ value: 'indefinido', label: t('Indefinido') }, { value: 'temporal', label: t('Temporal (< 1 año)') }]} />

      <Stepper label={t('Hijos menores de 25 que viven contigo')} value={form.children.length} onChange={setChildren} />
      {form.children.map((y, i) => (
        <TextInput key={i} mode="outlined" dense label={t('Año de nacimiento del hijo {n}', { n: i + 1 })}
          accessibilityLabel={t('Año de nacimiento del hijo {n}', { n: i + 1 })} keyboardType="number-pad" value={y}
          onChangeText={v => set({ children: form.children.map((c, j) => (j === i ? yearText(v) : c)) })} style={styles.input} />
      ))}
      {form.children.length > 0 && (
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>{t('Solo yo los tengo a mi cargo (cuentan enteros, no a medias)')}</Text>
          <Switch value={form.childrenFull} onValueChange={childrenFull => set({ childrenFull })} accessibilityLabel={t('Hijos solo a mi cargo')} />
        </View>
      )}

      <Stepper label={t('Padres o abuelos a tu cargo de 65 a 75 años')} value={form.ascendants65} onChange={ascendants65 => set({ ascendants65 })} />
      <Stepper label={t('Padres o abuelos a tu cargo de más de 75 años')} value={form.ascendants75} onChange={ascendants75 => set({ ascendants75 })} />

      <Text style={styles.label}>{t('Discapacidad')}</Text>
      <SegmentedButtons value={form.disability} onValueChange={disability => set({ disability })} style={styles.segmented}
        buttons={[{ value: 'none', label: t('No') }, { value: '33', label: '33–64 %' }, { value: '65', label: '≥ 65 %', accessibilityLabel: t('65 % o más') }]} />
      {form.disability !== 'none' && (
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>{t('Necesito ayuda de otra persona o tengo movilidad reducida')}</Text>
          <Switch value={form.assistance} onValueChange={assistance => set({ assistance })} accessibilityLabel={t('Ayuda de otra persona o movilidad reducida')} />
        </View>
      )}

      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>{t('Pago una hipoteca de mi casa comprada antes de 2013')}</Text>
        <Switch value={form.mortgage} onValueChange={mortgage => set({ mortgage })} accessibilityLabel={t('Hipoteca de vivienda anterior a 2013')} />
      </View>

      {autoJobs.length > 0 ? autoJobs.map(j => (
        <Text key={j.id} style={styles.result}>{t('{name}: retención calculada {rate} %', { name: j.name, rate: dec(j.irpfAuto.rate) })}</Text>
      )) : (
        <Text style={styles.hint}>{t('Para usarlo, en Perfil elige «Calcularlo» en el IRPF de tu trabajo.')}</Text>
      )}

      {dirty && (
        <Button mode="contained-tonal" style={styles.btn} onPress={() => setTaxProfile(fromForm(form))}>
          {t('Guardar')}
        </Button>
      )}
    </View>
  )
}

const useStyles = makeStyles(t => ({
  section:    { ...cardStyle(t), padding: 16, marginTop: 16 },
  title:      { fontFamily: font.semibold, fontSize: 17, color: t.colors.onSurface, marginBottom: 6 },
  label:      { fontFamily: font.medium, fontSize: 14, color: t.colors.onSurface, marginTop: 8, marginBottom: 4 },
  hint:       { fontFamily: font.regular, color: t.colors.muted, fontSize: 13, marginBottom: 8 },
  radio:      { fontFamily: font.regular, fontSize: 14, textAlign: 'left' },
  radioItem:  { paddingVertical: 2, paddingHorizontal: 0 },
  input:      { marginBottom: 8, backgroundColor: t.colors.surface },
  segmented:  { marginBottom: 8 },
  stepRow:    { flexDirection: 'row', alignItems: 'center' },
  stepLabel:  { flex: 1, fontFamily: font.regular, color: t.colors.onSurface },
  stepValue:  { fontFamily: font.semibold, fontSize: 16, minWidth: 20, textAlign: 'center', color: t.colors.onSurface },
  switchRow:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 6 },
  switchLabel:{ flex: 1, fontFamily: font.regular, color: t.colors.onSurface, marginRight: 8 },
  result:     { fontFamily: font.semibold, color: t.colors.primary, marginTop: 8 },
  btn:        { alignSelf: 'flex-end', borderRadius: 12, marginTop: 8 }
}))
