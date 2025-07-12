// src/screens/PunchScreen.js

import React, {
  useContext,
  useLayoutEffect,
  useState
} from 'react'
import {
  SafeAreaView,
  View,
  StyleSheet,
  FlatList
} from 'react-native'
import {
  Text,
  Button,
  List,
  Divider,
  Menu,
  TouchableRipple
} from 'react-native-paper'
import { format, parseISO, isSameDay } from 'date-fns'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { AppContext } from '../context/AppContext'

export default function PunchScreen() {
  const insets = useSafeAreaInsets()
  const navigation = useNavigation()

  // contexto de trabajos y registros
  const {
    jobs,
    selectedJobId,
    setSelectedJobId,
    entries
  } = useContext(AppContext)

  const currentJob = jobs.find(j => j.id === selectedJobId)

  // menú para cambiar perfil
  const [menuVisible, setMenuVisible] = useState(false)
  const openMenu  = () => setMenuVisible(true)
  const closeMenu = () => setMenuVisible(false)

  // configuramos la cabecera con menú de perfiles
  useLayoutEffect(() => {
    navigation.setOptions({
      headerLeft: () => (
        <Menu
          visible={menuVisible}
          onDismiss={closeMenu}
          anchor={
            <TouchableRipple
              onPress={openMenu}
              style={styles.anchor}
            >
              <Text style={styles.anchorText}>
                {currentJob?.name || 'Seleccionar perfil'}
              </Text>
            </TouchableRipple>
          }
        >
          {jobs.map(job => (
            <Menu.Item
              key={job.id}
              title={job.name}
              onPress={() => {
                setSelectedJobId(job.id)
                closeMenu()
              }}
            />
          ))}
        </Menu>
      ),
      headerTitle: 'Fichajes'
    })
  }, [navigation, menuVisible, jobs, selectedJobId])

  // filtramos y ordenamos registros del perfil activo
  const records = entries
    .filter(e => e.jobId === selectedJobId)
    .sort((a, b) => new Date(b.start) - new Date(a.start))

  // navegación al Calendario con fecha
  const goToCalendar = dayString => {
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
    <SafeAreaView
      style={[styles.safeArea, { paddingTop: insets.top }]}
    >
      <View style={styles.container}>
        <Button
          icon="calendar-month"
          mode="outlined"
          onPress={() => navigation.navigate('Calendario')}
          style={styles.calendarBtn}
        >
          Ir al calendario
        </Button>

        <Text style={styles.title}>
          Registros recientes — {currentJob?.name || 'Sin perfil'}
        </Text>
        <Divider style={styles.divider} />

        <FlatList
          data={records}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          ItemSeparatorComponent={() => <Divider />}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              No hay registros para este perfil.
            </Text>
          }
        />
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F3F4F6'
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingBottom: 16
  },
  anchor: {
    marginLeft: 16,
    padding: 8
  },
  anchorText: {
    fontSize: 16,
    fontWeight: '500'
  },
  calendarBtn: {
    marginBottom: 16
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center'
  },
  divider: {
    marginBottom: 16
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 20,
    color: '#555'
  }
})
