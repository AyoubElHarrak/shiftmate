// src/components/ShiftSwaps.js
//
// Calendario → cambios de turno con compañeros: los del día elegido, el
// botón para apuntar uno y el saldo de quién debe turnos a quién.
// Ver src/utils/swaps.js.

import React, { useContext, useMemo, useState } from 'react'
import { View } from 'react-native'
import { Text, Button, Dialog, Portal, TextInput, SegmentedButtons, Chip, IconButton, useTheme } from 'react-native-paper'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { AppContext } from '../context/AppContext'
import { swapBalances, knownPeople } from '../utils/swaps'
import { useT } from '../i18n'
import { font, cardStyle, makeStyles } from '../theme'

export default function ShiftSwaps({ day }) {
  const styles = useStyles()
  const theme = useTheme()
  const t = useT()
  const { swaps = [], addSwap, deleteSwap, settleSwaps } = useContext(AppContext)
  const [form, setForm] = useState(null) // { person, direction, note }
  const [settle, setSettle] = useState(null) // saldo a saldar

  const daySwaps = swaps.filter(s => s.day === day)
  const balances = useMemo(() => swapBalances(swaps), [swaps])
  const people = useMemo(() => knownPeople(swaps), [swaps])

  const swapLabel = s => t(s.direction === 'covered' ? 'Hice el turno de {name}' : '{name} hizo mi turno', { name: s.person })
  const balanceLabel = b => b.balance > 0
    ? (b.balance === 1 ? t('{name} te debe 1 turno', { name: b.person }) : t('{name} te debe {n} turnos', { name: b.person, n: b.balance }))
    : b.balance < 0
      ? (b.balance === -1 ? t('Debes 1 turno a {name}', { name: b.person }) : t('Debes {n} turnos a {name}', { name: b.person, n: -b.balance }))
      : t('Con {name} estáis en paz', { name: b.person })

  return (
    <>
      {daySwaps.map(s => (
        <View key={s.id} style={styles.dayItem} testID="swap-item">
          <MaterialCommunityIcons name="swap-horizontal" size={18} color={theme.colors.primary} />
          <View style={styles.flex}>
            <Text style={styles.dayText}>{swapLabel(s)}{s.settled ? ` · ${t('saldado')}` : ''}</Text>
            {!!s.note && <Text style={styles.note}>{s.note}</Text>}
          </View>
          <IconButton icon="trash-can-outline" size={18} iconColor={theme.colors.error}
            accessibilityLabel={t('Eliminar cambio de turno')} onPress={() => deleteSwap(s.id)} />
        </View>
      ))}

      <Button mode="outlined" icon="swap-horizontal" style={styles.btn}
        onPress={() => setForm({ person: '', direction: 'covered', note: '' })}>
        {t('Apuntar cambio de turno')}
      </Button>

      {balances.length > 0 && (
        <View style={styles.card} testID="swap-balances">
          <Text style={styles.title} accessibilityRole="header">{t('Cambios de turno pendientes')}</Text>
          {balances.map(b => (
            <View key={b.person} style={styles.balanceRow}>
              <MaterialCommunityIcons size={18}
                name={b.balance > 0 ? 'arrow-down-bold-circle-outline' : b.balance < 0 ? 'arrow-up-bold-circle-outline' : 'check-circle-outline'}
                color={b.balance > 0 ? theme.colors.success : b.balance < 0 ? theme.colors.error : theme.colors.muted} />
              <Text style={styles.balanceText}>{balanceLabel(b)}</Text>
              <Button compact mode="text" onPress={() => setSettle(b)} accessibilityLabel={t('Saldar con {name}', { name: b.person })}>
                {t('Saldar')}
              </Button>
            </View>
          ))}
        </View>
      )}

      <Portal>
        <Dialog visible={!!form} onDismiss={() => setForm(null)}>
          <Dialog.Title>{t('Cambio de turno')}</Dialog.Title>
          <Dialog.Content>
            <SegmentedButtons
              value={form?.direction || 'covered'}
              onValueChange={direction => setForm(f => ({ ...f, direction }))}
              buttons={[
                { value: 'covered', label: t('Hice el suyo') },
                { value: 'covered-me', label: t('Hizo el mío') }
              ]}
              style={styles.segmented}
            />
            <TextInput mode="outlined" label={t('Compañero/a')} accessibilityLabel={t('Nombre del compañero o compañera')}
              value={form?.person || ''} onChangeText={person => setForm(f => ({ ...f, person }))} style={styles.input} />
            {people.length > 0 && (
              <View style={styles.chips}>
                {people.map(p => (
                  <Chip key={p} compact selected={form?.person === p} onPress={() => setForm(f => ({ ...f, person: p }))}>{p}</Chip>
                ))}
              </View>
            )}
            <TextInput mode="outlined" label={t('Nota (opcional)')} accessibilityLabel={t('Nota')}
              value={form?.note || ''} onChangeText={note => setForm(f => ({ ...f, note }))} style={styles.input} />
            <Text style={styles.note}>{t('No cambia tu nómina: si haces su turno, apúntalo también como turno trabajado.')}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setForm(null)}>{t('Cancelar')}</Button>
            <Button disabled={!form?.person?.trim()} onPress={() => {
              addSwap({ day, person: form.person.trim(), direction: form.direction, ...(form.note.trim() ? { note: form.note.trim() } : {}) })
              setForm(null)
            }}>{t('Guardar')}</Button>
          </Dialog.Actions>
        </Dialog>
        <Dialog visible={!!settle} onDismiss={() => setSettle(null)}>
          <Dialog.Title>{t('Saldar con {name}', { name: settle?.person || '' })}</Dialog.Title>
          <Dialog.Content>
            <Text>{t('Los cambios con {name} quedan saldados y dejan de contar. Seguirán en el calendario.', { name: settle?.person || '' })}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setSettle(null)}>{t('Cancelar')}</Button>
            <Button onPress={() => { settleSwaps(settle.person); setSettle(null) }}>{t('Saldar')}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  )
}

const useStyles = makeStyles(th => ({
  dayItem:     { flexDirection: 'row', alignItems: 'center', paddingVertical: 2 },
  flex:        { flex: 1, marginLeft: 8 },
  dayText:     { fontFamily: font.medium, color: th.colors.onSurface },
  note:        { fontFamily: font.regular, color: th.colors.muted, fontSize: 13 },
  btn:         { marginTop: 8, borderRadius: 14 },
  card:        { ...cardStyle(th), padding: 14, marginTop: 12 },
  title:       { fontFamily: font.semibold, fontSize: 15, color: th.colors.onSurface, marginBottom: 4 },
  balanceRow:  { flexDirection: 'row', alignItems: 'center' },
  balanceText: { flex: 1, fontFamily: font.regular, color: th.colors.onSurface, marginLeft: 8 },
  segmented:   { marginBottom: 10 },
  input:       { marginBottom: 8, backgroundColor: th.colors.surface },
  chips:       { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }
}))
