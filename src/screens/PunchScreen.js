// src/screens/PunchScreen.js

import React, { useContext, useMemo } from 'react'
import { SafeAreaView, View, StyleSheet, FlatList } from 'react-native'
import { Text, Button, List, Divider } from 'react-native-paper'
import { format, parseISO } from 'date-fns'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { AppContext } from '../context/AppContext'

export default function PunchScreen() {
  const insets = useSafeAreaInsets()
  const navigation = useNavigation()
  const { entries } = useContext(AppContext)

  // ordenar más recientes primero
  const records = useMemo(
    () => [...entries].sort((a, b) => new Date(b.start) - new Date(a.start)),
    [entries]
  )

  const goToCalendar = dayString => {
    // abre la pestaña Calendario y selecciona el día
    navigation.navigate('Calendario', { date: dayString })
  }

  const renderItem = ({ item }) => {
    const start = parseISO(item.start)
    const end = parseISO(item.end)
    const day = format(start, 'yyyy-MM-dd')
    return (
      <List.Item
        title={format(start, 'dd/MM/yyyy')}
        description={`${format(start, 'HH:mm')} – ${format(end, 'HH:mm')}`}
        left={props => <List.Icon {...props} icon="clock-outline" />}
        right={props => <List.Icon {...props} icon="chevron-right" />}
        onPress={() => goToCalendar(day)}
      />
    )
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F3F4F6' }}>
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <Button
          icon="calendar-month"
          mode="outlined"
          onPress={() => navigation.navigate('Calendario')}
          style={styles.calendarBtn}
        >
          Ir al calendario
        </Button>

        <Text style={styles.title}>Registros recientes</Text>
        <Divider style={{ marginBottom: 16 }} />

        <FlatList
          data={records}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          ItemSeparatorComponent={() => <Divider />}
          ListEmptyComponent={
            <Text style={{ textAlign: 'center', marginTop: 20 }}>
              No hay registros aún.
            </Text>
          }
        />
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  calendarBtn: {
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
})
