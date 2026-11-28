// src/components/ConvenioList.js
//
// Lista de convenios precargados (src/data/convenios.js). Cada fila dice si
// las cifras están comprobadas, por revisar o si es solo una plantilla, y
// enseña la fuente. La usan la bienvenida y la pestaña Perfil.

import React from 'react'
import { View } from 'react-native'
import { Text, TouchableRipple } from 'react-native-paper'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { CONVENIOS } from '../data/convenios'
import { useT } from '../i18n'
import { font, makeStyles } from '../theme'

const STATUS = {
  oficial:   { icon: 'check-decagram', label: 'Cifras oficiales {year}' },
  revisar:   { icon: 'alert-circle-outline', label: 'Cifras aproximadas {year}, por revisar' },
  plantilla: { icon: 'pencil-outline', label: 'Sin cifras: pon las de tu nómina' }
}

export function statusLabel(t, c) {
  return t(STATUS[c.status].label, { year: c.year || '' })
}

export default function ConvenioList({ onSelect, showSources = true }) {
  const styles = useStyles()
  const t = useT()
  return (
    <View>
      {CONVENIOS.map(c => (
        <TouchableRipple key={c.id} onPress={() => onSelect(c)} style={styles.row} borderless
          accessibilityRole="button" accessibilityLabel={t(c.name)} testID={`convenio-${c.id}`}>
          <View>
            <View style={styles.line}>
              <Text style={styles.name}>{t(c.name)}</Text>
              <MaterialCommunityIcons name="chevron-right" size={20} style={styles.chevron} />
            </View>
            <View style={styles.line}>
              <MaterialCommunityIcons name={STATUS[c.status].icon} size={14}
                style={c.status === 'oficial' ? styles.ok : c.status === 'revisar' ? styles.warn : styles.muted} />
              <Text style={styles.status}>{t(c.scope)} · {statusLabel(t, c)}</Text>
            </View>
            {showSources && c.status !== 'plantilla' && (
              <Text style={styles.source}>
                {t('Fuente')}: {t(c.source)}
              </Text>
            )}
          </View>
        </TouchableRipple>
      ))}
    </View>
  )
}

const useStyles = makeStyles(t => ({
  row:     { paddingVertical: 12, paddingHorizontal: 12, borderRadius: 12, marginBottom: 6, backgroundColor: t.colors.surfaceVariant },
  line:    { flexDirection: 'row', alignItems: 'center' },
  name:    { flex: 1, fontFamily: font.semibold, fontSize: 15, color: t.colors.onSurface },
  chevron: { color: t.colors.muted },
  status:  { fontFamily: font.regular, fontSize: 13, color: t.colors.onSurfaceVariant, marginLeft: 4, flex: 1 },
  source:  { fontFamily: font.regular, fontSize: 12, color: t.colors.muted, marginTop: 4 },
  ok:      { color: t.colors.success },
  warn:    { color: '#D97706' },
  muted:   { color: t.colors.muted }
}))
