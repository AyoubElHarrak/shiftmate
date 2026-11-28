# ShiftMate

**Aplicación móvil (Expo / React Native) para trabajadores con horarios irregulares.**

## 📋 Qué hace

- **Empezar en un minuto**: al abrirla por primera vez eliges dónde trabajas, la app crea el perfil con el sueldo y los pluses y te lleva a Fichar. Lo demás se ajusta después.
- **Convenios precargados**: salario mínimo 2026 (oficial), seguridad privada (cifras aproximadas por revisar) y plantillas de hostelería, comercio, limpieza, sanidad privada, dependencia y contact center, donde el sueldo cambia por provincia. Cada uno dice su año, su fuente y si las cifras están comprobadas. También desde Perfil con «Rellenar con un convenio». Para añadir o actualizar uno, ver `src/data/convenios.js`.
- **Compartir la semana**: en Calendario, el botón de compartir manda tus horarios de la semana (sin importes) por WhatsApp, correo… o los copia si el navegador no tiene menú de compartir.
- **Fichar en tiempo real**: «Fichar entrada» y «Fichar salida», con contador en vivo. El fichaje en curso se conserva aunque cierres la app.
- **Calendario de turnos**: varios turnos por día, cada uno con su perfil de trabajo, descanso no retribuido y nota. Añadir, editar y borrar, con aviso de solapes. Los turnos que más repites aparecen como atajos, y un turno se puede copiar y pegar en otros días.
- **Turnos planificados**: apunta tu cuadrante antes de trabajarlo y la app te dice lo que vas a cobrar en el mes (previsión). No cuentan en la nómina hasta que los confirmas; si fichas a esa hora, el fichaje sustituye al planificado.
- **Cuadrantes rotativos**: forma tu rotación (mañana, tarde, noche, libre…) y la app rellena las semanas que elijas con turnos planificados, respetando vacaciones, bajas y turnos ya apuntados.
- **Aviso para fichar**: con los turnos planificados, un aviso dentro de la app antes de entrar y si se te olvida fichar la salida (solo con la app abierta, sin notificaciones).
- **Perfiles de trabajo** (pestaña Perfil): salario base por hora, plus de nocturnidad y de festivos (€/h), IRPF y Seguridad Social (%), conceptos extra (€/mes), otras deducciones (%), otros conceptos no tributables (€/mes, con una calculadora de kilometraje, dietas, parking y peajes o gastos que adelantas: lo que pasa del límite exento de Hacienda va a conceptos extra), jornada semanal con plus de horas extra, jornada de contrato y pagas extra (en su mes o prorrateadas).
- **Vacaciones, bajas y días libres**: se marcan en el calendario (uno o varios días seguidos), con el saldo de vacaciones del año en días laborables o naturales.
- **Festivos**: nacionales y autonómicos descargados automáticamente, y locales añadidos a mano.
- **Jornada y bolsa de horas**: con la jornada de contrato del perfil, el resumen muestra las horas de más (complementarias) o de menos de cada mes y la bolsa de horas del año.
- **Resumen**: gráficas semanal, mensual y anual (horas y neto mes a mes, y de dónde sale el bruto: sueldo base, pluses y pagas), filtro por perfil, nómina estimada del mes (bruto, deducciones y neto), totales del año y objetivo mensual de horas o de neto.
- **Nómina real**: apunta lo que cobraste cada mes (neto y, si quieres, bruto) y la app te dice si coincide con la estimación o cuánto te falta o te sobra, y si la diferencia está en el bruto o en las deducciones.
- **PDF del mes**: resumen con los turnos, la nómina estimada, la nómina real y las ausencias, para guardar o compartir (también en la web).
- **Exportar CSV** de la semana, del mes o del año, listo para Excel en español.
- **Copia de seguridad**: exportar todos los datos a un archivo JSON e importarlos de nuevo (en Configurar).
- **Idiomas**: español, inglés y catalán (en Configurar; por defecto, el del teléfono).
- **Simulador de nómina**: en Resumen, «Simular: ¿y si…?» suma turnos de más (de día o de noche, en festivo) o una subida de sueldo y enseña el neto del mes al momento.
- **IRPF calculado**: con tus datos (situación familiar, hijos, ascendientes, discapacidad, contrato, hipoteca anterior a 2013) en Configurar, el perfil puede calcular el % de retención con el método de Hacienda (cifras de 2026 comprobadas con el algoritmo oficial de la AEAT del 10 de septiembre). Al apuntar el % de tu nómina real, avisa si te retienen de menos o de más.
- **Finiquito e indemnización**: en Perfil, según la fecha de alta y el motivo (baja voluntaria, fin de contrato, despido objetivo, improcedente o disciplinario).
- **Control de jornada**: avisos de más de 9 h al día, menos de 12 h de descanso entre jornadas, más de 6 días seguidos, más de 40 h semanales de media y más de 80 horas extra al año (Estatuto de los Trabajadores; límites ajustables en Configurar).
- **Cambios de turno**: apunta «hice el turno de Ana» o «Ana hizo el mío» y la app lleva quién debe turnos a quién.
- **Estadísticas**: neto y bruto por hora, media semanal, mejor mes, día que más trabajas y comparación con el año anterior.
- **Exportar al calendario**: archivo .ics con tus turnos (y los planificados) para el calendario del iPhone, Google u Outlook.
- **Accesibilidad**: tamaño de texto (A, A+, A++), alto contraste y etiquetas para VoiceOver.
- **¿Qué cosas puedo hacer?**: en Configurar (o con el botón ? de Resumen), 10 guías paso a paso que te llevan a cada pantalla con una barra que dice qué pulsar. La principal es «Calcula tu propia nómina» (perfil → convenio → datos del IRPF → festivos → turnos → nómina estimada → nómina real). Para añadir una, ver `src/data/guides.js`.

## 🧮 Cómo se calcula

- **Horas nocturnas**: de 22:00 a 06:00. **Horas festivas**: las que caen en un día festivo. Una hora puede ser nocturna y festiva a la vez y cobra ambos pluses.
- Un turno que termina antes de empezar (p. ej. 22:00–06:00) acaba al día siguiente, y cuenta en el día en que empieza.
- **Bruto** = horas × salario base + horas nocturnas × plus nocturnidad + horas festivas × plus festivos + conceptos extra.
- **Neto** = bruto − (IRPF + SS + otras deducciones) % del bruto + otros conceptos.
- **Pagas extra**: con 1, 2, 3 o 4 pagas al año (2 = junio y diciembre). En su mes se suma el importe entero al bruto de ese mes; prorrateadas, cada mes se suma pagas × importe / 12. Tributan como el resto del bruto.
- **Bolsa de horas**: la jornada de contrato se reparte de lunes a viernes (jornada / 5 cada día), sin contar festivos ni días marcados como vacaciones, baja o día libre. Diferencia = horas trabajadas − horas que tocaban, acumulada desde el primer turno del año.
- Los importes mensuales fijos (conceptos extra, pagas extra y otros conceptos) solo se suman en el resumen del mes y a los perfiles con algún turno ese mes.
- Los turnos sin perfil usan el primer perfil.
- **Horas extra**: si el perfil tiene jornada semanal, las horas que la superan en cada semana (lunes–domingo) cobran además el plus de horas extra. En el resumen mensual, una semana partida entre dos meses se evalúa por partes.
- Los **descansos no retribuidos** de un turno se restan de sus horas, en proporción entre normales, nocturnas y festivas.

- **IRPF calculado**: bruto anual previsto (el que pongas, o la media de tus meses × 12 + pagas extra, o la jornada de contrato) − Seguridad Social − reducción por rendimientos del trabajo − 2.000 € de gastos; cuota = escala(base) − escala(mínimo personal y familiar), con el tope del 43 % para sueldos bajos; tipo = cuota / bruto. Las tablas de cada año están en `src/data/irpf.js` (las de 2026 indican qué cifras están comprobadas). País Vasco y Navarra tienen tablas propias y no se calculan.
- **Finiquito**: días del último mes + vacaciones generadas y no disfrutadas + parte generada de la próxima paga extra. **Indemnización**: 33 días por año (45 antes del 12/02/2012) en el despido improcedente, 20 en el objetivo y 12 en el fin de contrato temporal, con sus topes; salario diario = bruto anual / 365.

Es una **estimación**: una nómina real puede tener prorratas, topes de cotización y otros conceptos.

## 🔒 Datos y privacidad

Todo se guarda solo en el teléfono (AsyncStorage). La copia de seguridad es un archivo que eliges tú dónde guardar o compartir. La única conexión externa es a [date.nager.at](https://date.nager.at) para descargar los festivos de España por año; la comunidad autónoma elegida se aplica en el dispositivo y no se envía.

## 📱 Usarla en el iPhone sin el ordenador (web app)

La versión web se publica sola en **https://ayoubelharrak.github.io/shiftmate/** cada vez que se actualiza `main` (workflow `.github/workflows/pages.yml`).

1. Abre ese enlace en **Safari** del iPhone.
2. Toca **Compartir** (cuadrado con flecha) → **Añadir a pantalla de inicio** → **Añadir**.
3. Ábrela desde el icono: se ve a pantalla completa, como una app, y funciona sin conexión.

- Los datos se guardan **solo en el iPhone** (almacenamiento del navegador). La web es pública pero no contiene datos de nadie.
- La app del icono tiene su propio almacenamiento, distinto del de la pestaña de Safari y del de Expo Go. Para pasar tus turnos: *Configurar → Copia de seguridad → Exportar copia* en la app antigua e *Importar copia* en la nueva.
- Si borras la app del inicio o los datos de Safari, se borran los turnos: exporta una copia de vez en cuando.
- Exportar CSV, PDF o copia abre la hoja de compartir del iPhone (Guardar en Archivos, correo, WhatsApp…).

Para probar la web en local: `npx expo start --web`.

## 🚀 Tecnologías

- **Expo SDK 58** / **React Native**
- **React Navigation** (stack + pestañas)
- **react-native-paper** y **react-native-paper-dates** (interfaz, selectores de fecha y hora)
- **react-native-calendars** (calendario)
- **AsyncStorage** (datos locales)
- **Formik** y **Yup** (formularios)
- **date-fns** (fechas)
- **expo-file-system** y **expo-sharing** (CSV y copia de seguridad)
- **expo-document-picker** (importar la copia de seguridad)
- **expo-print** (PDF en el móvil) y **jsPDF** (PDF en la web)
- **Jest** con **jest-expo** (tests)

## 🛠 Instalación y uso

1. Clona el repositorio e instala las dependencias:
   ```bash
   git clone https://github.com/AyoubElHarrak/shiftmate.git
   cd shiftmate
   npm install
   ```
2. Arranca el servidor de desarrollo:
   ```bash
   npx expo start
   ```
3. Abre la app con **Expo Go** (versión actual de la App Store o Google Play) escaneando el código QR.

Si cambias de versión de Expo, borra `node_modules`, vuelve a ejecutar `npm install` y arranca con `npx expo start -c` para limpiar la caché.

## 🧪 Tests

```bash
npm test
```

Los tests cubren el cálculo de horas y nómina, los turnos, los festivos, el CSV, la copia de seguridad y el guardado de datos. Se ejecutan con la zona horaria `Europe/Madrid` (ver `jest.global-setup.js`).

## 📁 Estructura

```
src/
  context/AppContext.js     datos de la app (turnos, perfiles, festivos, ajustes) y guardado
  screens/                  Calendario, Fichar, Resumen, Perfil, Configurar, bienvenida
  components/               gráficas, aviso para fichar y ajustes (idioma, festivos, vacaciones, avisos, copia)
  i18n/                     idiomas: t('texto en español'), traducciones en en.js y ca.js
  utils/
    calculations.js         horas normales / nocturnas / festivas
    payroll.js              bruto, deducciones y neto por perfil
    shifts.js               turnos: crear, solapes, fichaje en curso
    periods.js              agrupar por semana y mes
    holidays.js             festivos (API y selección por comunidad)
    export.js               CSV
    backup.js               copia de seguridad (JSON)
    planned.js              turnos planificados y previsión del mes
    rosters.js              cuadrantes rotativos
    hoursBank.js            jornada de contrato y bolsa de horas
    reminders.js            aviso para fichar
```

## 📄 Licencia

Ver [LICENSE](LICENSE).
