// src/data/guides.js
//
// «¿Qué cosas puedo hacer?»: guías paso a paso de lo que hace la app.
//
// Cada paso dice en qué pestaña se hace (`tab`) y, si hace falta, qué abrir
// allí (`open`): la guía te lleva y la barra de abajo te va diciendo qué
// pulsar. Los textos están en español y se traducen con t() (en.js y ca.js).
//
// Lo que se puede abrir desde una guía:
//   Perfil:     'convenio' (elegir convenio), 'calculator' (gastos),
//               'severance' (finiquito)
//   Resumen:    'simulator', y las secciones 'month' y 'year'
//   Configurar: las secciones 'guides', 'tax', 'holidays', 'vacation',
//               'limits', 'reminder' y 'backup'

export const GUIDES = [
  {
    id: 'payslip',
    icon: 'cash-multiple',
    title: 'Calcula tu propia nómina',
    summary: 'Sueldo, pluses, IRPF y neto del mes, y compáralo con lo que cobras.',
    steps: [
      { tab: 'Perfil', open: 'convenio', text: 'Busca tu convenio para rellenar el sueldo y los pluses de tu sector. Si no está, cierra y pon tu precio por hora y tus pluses a mano.' },
      { tab: 'Perfil', text: 'Revisa las pagas extra y la Seguridad Social. En IRPF elige «Calcularlo» y pulsa «Crear perfil» (o «Actualizar perfil»).' },
      { tab: 'Configurar', open: 'tax', text: 'En «Tus datos para el IRPF» pon tu situación familiar, tus hijos y tu contrato, y pulsa «Guardar».' },
      { tab: 'Configurar', open: 'holidays', text: 'Elige tu comunidad autónoma en «Festivos» para que el plus de festivos salga bien.' },
      { tab: 'Calendario', text: 'Apunta tus turnos: toca un día y pulsa «Añadir turno». También puedes fichar en la pestaña Fichar.' },
      { tab: 'Resumen', open: 'month', text: 'En «Mes» tienes tu nómina estimada: bruto, pluses, deducciones y neto.' },
      { tab: 'Resumen', open: 'month', text: 'Cuando cobres, pulsa «Apuntar lo cobrado» y pon las cifras de tu nómina: la app te dice si coinciden y si tu IRPF está bien.' }
    ]
  },
  {
    id: 'punch',
    icon: 'clock-outline',
    title: 'Fichar la entrada y la salida',
    summary: 'Guarda el turno real con un toque al llegar y al irte.',
    steps: [
      { tab: 'Fichar', text: 'Al llegar al trabajo, elige el perfil y pulsa «Fichar entrada».' },
      { tab: 'Fichar', text: 'Al terminar, pulsa «Fichar salida»: el turno se guarda solo en el calendario.' },
      { tab: 'Configurar', open: 'reminder', text: 'En «Aviso para fichar» puedes pedir que la app te avise antes de que empiece y acabe tu turno.' }
    ]
  },
  {
    id: 'roster',
    icon: 'calendar-sync',
    title: 'Planificar tu cuadrante',
    summary: 'Rellena semanas de turnos rotativos de una vez y mira cuánto cobrarás.',
    steps: [
      { tab: 'Calendario', text: 'Toca el día en que empieza tu rotación y pulsa «Cuadrante rotativo desde este día».' },
      { tab: 'Calendario', text: 'Toca los turnos en orden (mañana, tarde, noche, libre…), elige cuántas semanas y pulsa «Aplicar».' },
      { tab: 'Calendario', text: 'Los turnos planificados se ven en el calendario. Confírmalos cuando los trabajes para que cuenten en la nómina.' },
      { tab: 'Resumen', open: 'month', text: 'En «Previsión del mes» ves el neto si trabajas todo lo planificado.' }
    ]
  },
  {
    id: 'absences',
    icon: 'beach',
    title: 'Vacaciones, bajas y días libres',
    summary: 'Marca tus ausencias y lleva la cuenta de los días que te quedan.',
    steps: [
      { tab: 'Configurar', open: 'vacation', text: 'En «Vacaciones» pon los días que tienes al año y si son laborables o naturales.' },
      { tab: 'Calendario', text: 'Toca un día y pulsa «Marcar vacaciones, baja o día libre». Puedes marcar varios días seguidos.' },
      { tab: 'Calendario', text: 'Debajo del día verás cuántos días de vacaciones te quedan.' }
    ]
  },
  {
    id: 'swaps',
    icon: 'account-switch-outline',
    title: 'Cambios de turno con compañeros',
    summary: 'Apunta quién te debe un turno y a quién se lo debes tú.',
    steps: [
      { tab: 'Calendario', text: 'Baja hasta «Cambio de turno» y pulsa «Apuntar cambio de turno».' },
      { tab: 'Calendario', text: 'Pon el nombre de tu compañero o compañera y si hiciste su turno o hizo el tuyo. Cuando estéis en paz, pulsa «Saldar».' }
    ]
  },
  {
    id: 'simulator',
    icon: 'calculator-variant-outline',
    title: 'Simular: ¿y si…?',
    summary: 'Mira cuánto cobrarías con más turnos, más noches o una subida.',
    steps: [
      { tab: 'Resumen', open: 'simulator', text: 'Cambia los turnos de más, las noches, los festivos o la subida de sueldo y mira cómo cambia el neto del mes.' }
    ]
  },
  {
    id: 'expenses',
    icon: 'car-outline',
    title: 'Kilometraje, dietas y otros gastos',
    summary: 'Calcula lo que te pagan por desplazamientos y qué parte tributa.',
    steps: [
      { tab: 'Perfil', open: 'calculator', text: 'Pon tus kilómetros, dietas, parking o comidas al mes. La calculadora separa lo que no paga IRPF.' },
      { tab: 'Perfil', text: 'Pulsa «Añadir al perfil» y después guarda el perfil: se sumará a tu nómina.' }
    ]
  },
  {
    id: 'severance',
    icon: 'briefcase-remove-outline',
    title: 'Calcular el finiquito',
    summary: 'Finiquito e indemnización si dejas el trabajo o te despiden.',
    steps: [
      { tab: 'Perfil', open: 'severance', text: 'Pon tu fecha de alta, tu último día y por qué termina: verás el finiquito y la indemnización en bruto.' }
    ]
  },
  {
    id: 'limits',
    icon: 'timer-sand',
    title: 'Controlar tu jornada',
    summary: 'Avisos si pasas de las horas máximas o descansas poco entre turnos.',
    steps: [
      { tab: 'Configurar', open: 'limits', text: 'En «Control de jornada» activa los avisos y pon el máximo de horas al día y el descanso mínimo entre jornadas.' },
      { tab: 'Resumen', open: 'month', text: 'En «Control de jornada» ves si este mes cumples los límites y tu media semanal.' }
    ]
  },
  {
    id: 'export',
    icon: 'export-variant',
    title: 'Exportar y compartir',
    summary: 'PDF y CSV de tus horas, tu calendario del móvil y tus compañeros.',
    steps: [
      { tab: 'Resumen', open: 'month', text: 'Pulsa «PDF del mes» o el CSV para guardar o enviar tus horas y tu nómina.' },
      { tab: 'Calendario', text: 'Arriba, el botón del calendario pasa tus turnos al calendario del móvil, y el de compartir envía los turnos de la semana.' },
      { tab: 'Configurar', open: 'backup', text: 'En «Copia de seguridad» pulsa «Exportar copia» para guardar todos tus datos y poder recuperarlos.' }
    ]
  }
]

export const guideById = id => GUIDES.find(g => g.id === id)
