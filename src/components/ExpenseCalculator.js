// src/components/ExpenseCalculator.js
//
// Calculadora de gastos (Perfil → «Otros conceptos» → Calculadora):
// kilometraje, dietas, parking y peajes, y comidas u otros gastos que
// adelantas. Calcula el importe al mes y lo añade al perfil: lo exento a
// «Otros conceptos» y lo que pasa del límite de Hacienda a «Conceptos extra».
// Ver src/utils/expenses.js.

import React, { useEffect, useState } from 'react'
import { View, ScrollView } from 'react-native'
import { Dialog, Portal, Button, Text, TextInput, SegmentedButtons, Chip } from 'react-native-paper'
import {
  calcExpense, KM_RATE_LIMIT, DIET_LIMITS, LIMITS_YEAR
} from '../utils/expenses'
import { useT, eur, dec } from '../i18n'
import { font, makeStyles } from '../theme'

const decimal = value => {
  const val = value.replace(',', '.')
  return /^\d*\.?\d{0,2}$/.test(val) ? val : val.slice(0, -1)
}
const kmText = v => { const k = Number(v.replace(',', '.')) || 0; return dec(k, Number.isInteger(k) ? 0 : 1) }
const integer = value => value.replace(/[^0-9]/g, '').slice(0, 4)

/**
 * @param {boolean} visible
 * @param {number} defaultDays  días trabajados al mes (para rellenar)
 * @param {(result, description, taxableDescription) => void} onAdd
 * @param {() => void} onDismiss
 */
export default function ExpenseCalculator({ visible, defaultDays = 20, onAdd, onDismiss }) {
  const styles = useStyles()
  const t = useT()
  const [type, setType] = useState('km')
  const [km, setKm] = useState('')
  const [rate, setRate] = useState(String(KM_RATE_LIMIT))
  const [days, setDays] = useState(String(defaultDays))
  const [dietKind, setDietKind] = useState('media')
  const [dietAmount, setDietAmount] = useState(String(DIET_LIMITS.media))
  const [amount, setAmount] = useState('')
  const [times, setTimes] = useState('')
  const [concept, setConcept] = useState('')

  // Al abrir: días del perfil y campos limpios
  useEffect(() => {
    if (!visible) return
    setDays(String(defaultDays))
    setKm(''); setAmount(''); setTimes(''); setConcept('')
  }, [visible, defaultDays])

  const input = type === 'km' ? { km, days, rate }
    : type === 'dieta' ? { kind: dietKind, amount: dietAmount, days }
    : { amount, times }
  const result = calcExpense(type, input)

  const descriptions = () => {
    const n = Number(days) || 0
    const base = type === 'km'
      ? t('Kilometraje ({km} km × {days} días)', { km: kmText(km), days: n })
      : type === 'dieta'
        ? (dietKind === 'media' ? t('Medias dietas ({days} días)', { days: n }) : t('Dietas completas ({days} días)', { days: n }))
        : type === 'parking' ? t('Parking y peajes')
        : (concept.trim() || t('Comidas y otros gastos'))
    return [base, t('{name}: parte que tributa', { name: base })]
  }

  const daysField = (
    <TextInput mode="outlined" label={t('Días al mes')} accessibilityLabel={t('Días al mes')}
      keyboardType="number-pad" value={days} onChangeText={v => setDays(integer(v))} style={styles.input} />
  )

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog} testID="expense-calculator">
        <Dialog.Title>{t('Calculadora de gastos')}</Dialog.Title>
        <Dialog.ScrollArea style={styles.scrollArea}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.chips}>
              {[
                { value: 'km', label: t('Kilometraje'), icon: 'car-outline' },
                { value: 'dieta', label: t('Dietas'), icon: 'silverware-fork-knife' },
                { value: 'parking', label: t('Parking y peajes'), icon: 'parking' },
                { value: 'gasto', label: t('Comidas y otros gastos'), icon: 'receipt-text-outline' }
              ].map(o => (
                <Chip key={o.value} icon={o.icon} selected={type === o.value} mode={type === o.value ? 'flat' : 'outlined'}
                  onPress={() => setType(o.value)} style={styles.chip} accessibilityLabel={o.label}>
                  {o.label}
                </Chip>
              ))}
            </View>

            {type === 'km' && (
              <>
                <Text style={styles.hint}>{t('Para viajes de trabajo con tu propio coche. Ir de casa a tu centro de trabajo habitual normalmente no está exento.')}</Text>
                <TextInput mode="outlined" label={t('Km por día (ida y vuelta)')} accessibilityLabel={t('Km por día')}
                  keyboardType="numeric" value={km} onChangeText={v => setKm(decimal(v))} style={styles.input} />
                {daysField}
                <TextInput mode="outlined" label={t('Precio por km (€)')} accessibilityLabel={t('Precio por km')}
                  keyboardType="numeric" value={rate} onChangeText={v => setRate(decimal(v))} style={styles.input} />
                <Text style={styles.hint}>{t('Hacienda no cobra IRPF hasta {limit} €/km (aprox., {year}). Usa el precio de tu convenio si es otro.', { limit: dec(KM_RATE_LIMIT), year: LIMITS_YEAR })}</Text>
              </>
            )}

            {type === 'dieta' && (
              <>
                <SegmentedButtons
                  value={dietKind}
                  onValueChange={k => {
                    setDietKind(k)
                    // Si no habías cambiado el importe, pone el límite del otro tipo
                    if (Number(dietAmount) === DIET_LIMITS[dietKind]) setDietAmount(String(DIET_LIMITS[k]))
                  }}
                  buttons={[{ value: 'media', label: t('Media dieta') }, { value: 'completa', label: t('Completa') }]}
                  style={styles.segmented}
                />
                <Text style={styles.hint}>
                  {dietKind === 'media'
                    ? t('Comes fuera por trabajo, en otro municipio, sin dormir fuera.')
                    : t('Duermes fuera por trabajo (el hotel va aparte, con factura).')}
                </Text>
                <TextInput mode="outlined" label={t('Importe por día (€)')} accessibilityLabel={t('Importe por día')}
                  keyboardType="numeric" value={dietAmount} onChangeText={v => setDietAmount(decimal(v))} style={styles.input} />
                {daysField}
                <Text style={styles.hint}>{t('Sin IRPF hasta {limit} €/día en España (aprox., {year}). Usa el importe de tu convenio.', { limit: dec(DIET_LIMITS[dietKind]), year: LIMITS_YEAR })}</Text>
              </>
            )}

            {(type === 'parking' || type === 'gasto') && (
              <>
                <Text style={styles.hint}>
                  {type === 'parking'
                    ? t('Parking y peajes que pagas tú en desplazamientos de trabajo. Guarda los tiques.')
                    : t('Comidas, material u otros gastos que pagas tú y te tiene que devolver la empresa. Guarda las facturas.')}
                </Text>
                {type === 'gasto' && (
                  <TextInput mode="outlined" label={t('Concepto (p. ej. Comida con cliente)')} accessibilityLabel={t('Concepto')}
                    value={concept} onChangeText={setConcept} style={styles.input} />
                )}
                <TextInput mode="outlined" label={t('Importe cada vez (€)')} accessibilityLabel={t('Importe cada vez')}
                  keyboardType="numeric" value={amount} onChangeText={v => setAmount(decimal(v))} style={styles.input} />
                <TextInput mode="outlined" label={t('Veces al mes')} accessibilityLabel={t('Veces al mes')}
                  keyboardType="number-pad" value={times} onChangeText={v => setTimes(integer(v))} style={styles.input} />
                <Text style={styles.hint}>{t('Si te lo devuelven con justificante, no tributa.')}</Text>
              </>
            )}

            <View style={styles.result} testID="expense-result">
              <Text style={styles.resultLabel}>{t('Al mes')}</Text>
              <Text style={styles.resultValue}>{eur(result.total)}</Text>
              {result.taxable > 0 && (
                <Text style={styles.hint}>
                  {t('{exempt} sin IRPF y {taxable} que tributan (lo que pasa del límite).', { exempt: eur(result.exempt), taxable: eur(result.taxable) })}
                </Text>
              )}
            </View>
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          <Button onPress={onDismiss}>{t('Cancelar')}</Button>
          <Button
            mode="contained"
            disabled={!(result.total > 0)}
            onPress={() => {
              const [d, td] = descriptions()
              onAdd(result, d, td)
            }}
          >
            {t('Añadir al perfil')}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  )
}

const useStyles = makeStyles(th => ({
  dialog:      { maxHeight: '90%' },
  scrollArea:  { paddingHorizontal: 0 },
  content:     { paddingHorizontal: 20, paddingVertical: 12 },
  segmented:   { marginBottom: 12 },
  chips:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip:        { borderRadius: 10 },
  input:       { marginBottom: 8, backgroundColor: th.colors.surface },
  hint:        { fontFamily: font.regular, color: th.colors.muted, fontSize: 13, marginBottom: 8 },
  result:      { backgroundColor: th.colors.surfaceVariant, borderRadius: 12, padding: 12, marginTop: 4 },
  resultLabel: { fontFamily: font.medium, fontSize: 13, color: th.colors.muted },
  resultValue: { fontFamily: font.semibold, fontSize: 22, color: th.colors.onSurface, marginBottom: 4 }
}))
