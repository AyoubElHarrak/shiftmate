// src/screens/SummaryScreen.js
//
// Resumen semanal y mensual: horas, gráfica y nómina estimada (bruto,
// deducciones y neto) por perfil de trabajo o de todos juntos, y comparación
// con la nómina que se cobró de verdad.

import React, { useContext, useState, useMemo, useEffect, useRef } from 'react'
import { useRoute, useNavigation } from '@react-navigation/native'
import { View, ScrollView, Platform, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Text, Button, IconButton, Chip, Divider, Snackbar, ProgressBar, Dialog, Portal, SegmentedButtons, TextInput, useTheme } from 'react-native-paper'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import {
  startOfMonth,
  startOfWeek,
  addMonths,
  addWeeks,
  addDays,
  format
} from 'date-fns'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { saveFileWeb } from '../utils/webFile'

import HoursBarChart from '../components/HoursBarChart'
import { AppContext } from '../context/AppContext'
import { generateCsv, generateYearCsv } from '../utils/export'
import { calcPayroll, calcYear, goalProgress, grossComposition, NO_JOB } from '../utils/payroll'
import PayCompositionChart from '../components/PayCompositionChart'
import PayrollSimulator from '../components/PayrollSimulator'
import WorkLimitsCard from '../components/WorkLimitsCard'
import StatsCard from '../components/StatsCard'
import { yearStats } from '../utils/stats'
import { monthComparison, yearComparison } from '../utils/payslips'
import { applyAutoIrpf, compareWithholding } from '../utils/irpf'
import { buildMonthReport } from '../utils/report'
import { vacationBalance } from '../utils/absences'
import { shareReportPdf, preloadPdf } from '../utils/sharePdf'
import { forecastPeriod } from '../utils/planned'
import { hoursBank } from '../utils/hoursBank'
import { jobForShift } from '../utils/shifts'
import { entriesBetween, weekBars, monthBars } from '../utils/periods'
import ScreenHeader from '../components/ScreenHeader'
import HideMoneyButton from '../components/HideMoneyButton'
import { t, useT, money as eur, hrs, dec, fmt, monthYear, isMoneyHidden } from '../i18n'
import { font, cardStyle, jobColor, makeStyles } from '../theme'

const ALL = 'todos'
export { eur, hrs }

function Row({ label, value, strong, negative, muted }) {
  const styles = useStyles()
  return (
    <View style={styles.row} accessible accessibilityLabel={`${t(label)}: ${negative && !/^0[.,]00/.test(value) ? '−' : ''}${value}`}>
      <Text style={[styles.rowLabel, strong && styles.strong, muted && styles.muted]}>{t(label)}</Text>
      <Text style={[styles.rowValue, strong && styles.strong, negative && styles.negative, muted && styles.muted]}>
        {negative && !/^0[.,]00/.test(value) ? '−' : ''}{value}
      </Text>
    </View>
  )
}

export default function SummaryScreen() {
  const insets = useSafeAreaInsets()
  const theme  = useTheme()
  const styles = useStyles()
  const t      = useT()
  const {
    entries = [], jobs = [], holidays = [], settings = {}, setMonthlyGoal,
    payslips = {}, savePayslip, absences = {}, planned = []
  } = useContext(AppContext)

  const [weekStart, setWeekStart]   = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }))
  const [monthStart, setMonthStart] = useState(() => startOfMonth(new Date()))
  const [jobFilter, setJobFilter]   = useState(ALL)
  const [snack, setSnack]           = useState('')
  const [year, setYear]             = useState(() => new Date().getFullYear())
  const [goalForm, setGoalForm]     = useState(null) // { type, value } mientras se edita
  const [slipForm, setSlipForm]     = useState(null) // { id, name, net, gross, exists } nómina real
  const [simOpen, setSimOpen]       = useState(false)

  // Una guía de «¿Qué cosas puedo hacer?» puede abrir el simulador o bajar
  // hasta el mes o el año
  const route = useRoute()
  const navigation = useNavigation()
  const scroll = useRef(null)
  const sections = useRef({})
  useEffect(() => {
    const open = route.params?.guideOpen
    if (!open) return
    if (open === 'simulator') { setSimOpen(true); return }
    const id = setTimeout(() => {
      const y = sections.current[open]
      if (y != null) scroll.current?.scrollTo({ y: Math.max(0, y - 8), animated: true })
    }, 150)
    return () => clearTimeout(id)
  }, [route.params?.guideTs])
  // El generador de PDF (web) se carga aparte: lo pedimos ya para tenerlo listo
  useEffect(() => { preloadPdf().catch(() => {}) }, [])

  // Turnos del perfil elegido (los turnos sin perfil cuentan como el primero)
  const filtered = useMemo(
    () => jobFilter === ALL ? entries : entries.filter(e => jobForShift(e, jobs)?.id === jobFilter),
    [entries, jobs, jobFilter]
  )

  const weekEntries  = useMemo(() => entriesBetween(filtered, weekStart, addWeeks(weekStart, 1)), [filtered, weekStart])
  const monthEntries = useMemo(() => entriesBetween(filtered, monthStart, addMonths(monthStart, 1)), [filtered, monthStart])

  const week  = useMemo(() => calcPayroll(weekEntries, jobs, holidays), [weekEntries, jobs, holidays])
  const month = useMemo(
    () => calcPayroll(monthEntries, jobs, holidays, { includeMonthly: true, month: monthStart }),
    [monthEntries, jobs, holidays, monthStart]
  )
  const m = month.total
  // Previsión del mes: lo trabajado más los turnos planificados
  const forecast = useMemo(() => {
    const plan = jobFilter === ALL ? planned : planned.filter(e => jobForShift(e, jobs)?.id === jobFilter)
    return forecastPeriod(filtered, plan, jobs, holidays, monthStart, addMonths(monthStart, 1), { includeMonthly: true, month: monthStart })
  }, [filtered, planned, jobs, holidays, monthStart, jobFilter])
  const goal = goalProgress(settings.monthlyGoal, m)
  const fmtGoal = (type, n) => (type === 'net' ? eur(n) : hrs(n))
  const yearData = useMemo(() => calcYear(filtered, jobs, holidays, year), [filtered, jobs, holidays, year])
  const y = yearData.total
  const stats = useMemo(() => yearStats(filtered, jobs, holidays, year), [filtered, jobs, holidays, year])

  // Jornada de contrato y bolsa de horas
  const bank = useMemo(
    () => hoursBank(entries, jobs, { monthStart, year: monthStart.getFullYear(), absences, holidays, onlyJobId: jobFilter === ALL ? null : jobFilter }),
    [entries, jobs, monthStart, absences, holidays, jobFilter]
  )
  const signed = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${hrs(Math.abs(n))}`
  const diffText = n => (n > 0 ? t('Este mes: de más (complementarias)') : n < 0 ? t('Este mes: por debajo de tu jornada') : t('Este mes: justo tu jornada'))

  // Nómina real del mes frente a la estimada
  const monthKey = format(monthStart, 'yyyy-MM')
  const onlyJob  = jobFilter === ALL ? null : jobFilter
  const slipRows = useMemo(() => {
    const rows = monthComparison(month.byJob, jobs, payslips[monthKey], onlyJob)
    if (rows.length) return rows
    // Mes sin turnos: dejamos apuntar la nómina igualmente
    const job = onlyJob ? jobs.find(j => j.id === onlyJob) : jobs[0]
    return [{ id: job?.id || NO_JOB, job: job || null, estimated: { gross: 0, net: 0 }, real: null, comparison: null }]
  }, [month, jobs, payslips, monthKey, onlyJob])
  const showJobNames = jobs.length > 1 && jobFilter === ALL
  const yearSlips = useMemo(
    () => yearComparison(entries, jobs, holidays, year, payslips, onlyJob),
    [entries, jobs, holidays, year, payslips, onlyJob]
  )
  // IRPF calculado de cada perfil (aunque tenga el % puesto a mano), para
  // compararlo con el de la nómina real
  const calcIrpf = useMemo(() => {
    const out = {}
    applyAutoIrpf(jobs.map(j => ({ ...j, irpfMode: 'auto' })), { entries, holidays, settings })
      .forEach(j => { out[j.id] = j.irpfAuto })
    return out
  }, [jobs, entries, holidays, settings])
  const openSlip = r => setSlipForm({
    id: r.id,
    name: r.job?.name || '',
    net: r.real ? String(r.real.net).replace('.', ',') : '',
    gross: r.real?.gross != null ? String(r.real.gross).replace('.', ',') : '',
    irpf: r.real?.irpf != null ? String(r.real.irpf).replace('.', ',') : '',
    exists: !!r.real
  })
  const parseAmount = t => {
    const n = parseFloat(String(t || '').replace(',', '.'))
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null
  }
  const saveSlip = () => {
    const net = parseAmount(slipForm.net)
    if (net === null) return
    const gross = parseAmount(slipForm.gross)
    const irpf = parseAmount(slipForm.irpf)
    savePayslip(monthKey, slipForm.id, {
      net,
      ...(gross === null ? {} : { gross }),
      ...(irpf === null || irpf > 100 ? {} : { irpf })
    })
    setSlipForm(null)
    setSnack(t('Nómina guardada'))
  }
  const statusColor = st => (st === 'match' ? theme.colors.success : st === 'less' ? theme.colors.error : theme.colors.primary)

  const exportCsv = async (slice, prefix, date) => {
    const csv  = prefix === 'año'
      ? generateYearCsv(slice, jobs, holidays, date.getFullYear())
      : generateCsv(slice, jobs, holidays, { includeMonthly: prefix === 'mes' })
    const name = `shiftmate-${prefix === 'año' ? 'ano' : prefix}-${format(date, { semana: 'yyyyMMdd', mes: 'yyyyMM', año: 'yyyy' }[prefix])}.csv`
    try {
      if (Platform.OS === 'web') {
        await saveFileWeb(csv, name, 'text/csv')
        return
      }
      const file = new File(Paths.cache, name)
      file.create({ overwrite: true })
      await file.write(csv)
      await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: name })
    } catch (err) {
      console.warn('Error exportando CSV', err)
      setSnack(t('No se pudo exportar el CSV'))
    }
  }

  const exportPdf = async () => {
    try {
      const report = buildMonthReport({
        entries: monthEntries, jobs, holidays, monthStart, jobId: onlyJob, absences, payslips,
        vacation: vacationBalance(absences, monthStart.getFullYear(), settings, holidays)
      })
      await shareReportPdf(report)
    } catch (err) {
      console.warn('Error creando el PDF', err)
      setSnack(t('No se pudo crear el PDF'))
    }
  }

  const barColor = jobFilter === ALL ? undefined : jobColor(jobs, jobFilter)

  const weekTitle = `${fmt(weekStart, 'd MMM')} – ${fmt(addDays(weekStart, 6), 'd MMM')}`

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
    <ScrollView ref={scroll} contentContainerStyle={styles.container}>
      <ScreenHeader title={t('Resumen')} subtitle={t('Horas y nómina estimada')} right={<View style={styles.headerActions}>
        <IconButton icon="help-circle-outline" mode="contained-tonal" testID="open-guides"
          accessibilityLabel={t('¿Qué cosas puedo hacer?')}
          onPress={() => navigation.navigate('Configurar', { guideOpen: 'guides', guideTs: Date.now() })} />
        <HideMoneyButton />
      </View>} />
      {jobs.length > 1 && (
        <View style={styles.chips}>
          {[{ id: ALL, name: t('Todos') }, ...jobs].map(j => (
            <Chip
              key={j.id}
              selected={jobFilter === j.id}
              showSelectedOverlay
              icon={j.id === ALL ? undefined : ({ size }) => <MaterialCommunityIcons name="circle" size={size - 6} color={jobColor(jobs, j.id)} />}
              onPress={() => setJobFilter(j.id)}
              accessibilityLabel={t('Filtrar: {name}', { name: j.name || j.id })}
              style={styles.chip}
            >
              {j.name || `${t('Perfil')} ${j.id}`}
            </Chip>
          ))}
        </View>
      )}

      {/* Semana */}
      <Text style={styles.section} accessibilityRole="header">{t('Semana')}</Text>
      <HoursBarChart
        testID="week-chart"
        title={weekTitle}
        bars={weekBars(weekEntries, weekStart)}
        onPrev={() => setWeekStart(w => addWeeks(w, -1))}
        onNext={() => setWeekStart(w => addWeeks(w, 1))}
        color={barColor}
      />
      <View style={styles.card} testID="week-totals">
        <View style={styles.kpis}>
          <View style={styles.kpi} accessible accessibilityLabel={`${t('Horas')}: ${hrs(week.total.hours.total)}`}>
            <Text style={styles.kpiValue}>{hrs(week.total.hours.total)}</Text>
            <Text style={styles.kpiLabel}>{t('Horas')}</Text>
          </View>
          <View style={styles.kpi} accessible accessibilityLabel={`${t('Bruto')}: ${eur(week.total.gross)}`}>
            <Text style={styles.kpiValue}>{eur(week.total.gross)}</Text>
            <Text style={styles.kpiLabel}>{t('Bruto')}</Text>
          </View>
          <View style={styles.kpi} accessible accessibilityLabel={`${t('Neto estimado')}: ${eur(week.total.net)}`}>
            <Text style={[styles.kpiValue, styles.kpiAccent]}>{eur(week.total.net)}</Text>
            <Text style={styles.kpiLabel}>{t('Neto estimado')}</Text>
          </View>
        </View>
        {week.total.hours.overtime > 0 && <Row label="Horas extra" value={hrs(week.total.hours.overtime)} muted />}
      </View>

      <Button mode="outlined" icon="file-delimited" style={styles.exportBtn}
        onPress={() => exportCsv(weekEntries, 'semana', weekStart)}>
        {t('Exportar CSV de la semana')}
      </Button>


      {/* Mes */}
      <Text style={styles.section} accessibilityRole="header"
        onLayout={e => { sections.current.month = e.nativeEvent.layout.y }}>{t('Mes')}</Text>
      <HoursBarChart
        testID="month-chart"
        title={monthYear(monthStart)}
        bars={monthBars(monthEntries, monthStart)}
        onPrev={() => setMonthStart(d => addMonths(d, -1))}
        onNext={() => setMonthStart(d => addMonths(d, 1))}
        color={barColor}
      />

      <View style={styles.card} testID="month-goal">
        {goal ? (
          <>
            <View style={styles.row}>
              <Text style={styles.strong}>{t('Objetivo del mes')}</Text>
              <Text style={styles.rowValue}>{t('{a} de {b}', { a: fmtGoal(goal.type, goal.current), b: fmtGoal(goal.type, goal.target) })}</Text>
            </View>
            <View style={styles.progress}>
              <ProgressBar progress={goal.ratio} color={goal.ratio >= 1 ? theme.colors.success : theme.colors.primary} style={styles.progressBar} />
            </View>
            <Text style={styles.hint}>
              {goal.remaining > 0 ? t('Faltan {n} ({pct} %)', { n: fmtGoal(goal.type, goal.remaining), pct: Math.round(goal.ratio * 100) }) : t('¡Objetivo cumplido!')}
            </Text>
          </>
        ) : (
          <Text style={styles.hint}>{t('Sin objetivo mensual.')}</Text>
        )}
        <Button compact mode="text" style={styles.goalBtn}
          onPress={() => setGoalForm({ type: settings.monthlyGoal?.type || 'hours', value: settings.monthlyGoal?.value ? String(settings.monthlyGoal.value) : '' })}>
          {goal ? t('Cambiar objetivo') : t('Fijar objetivo')}
        </Button>
      </View>

      {forecast.plannedCount > 0 && (
        <View style={styles.card} testID="month-forecast-card">
          <Text style={styles.cardTitle} accessibilityRole="header">{t('Previsión del mes')}</Text>
          <Text style={styles.bigNet}>{eur(forecast.forecast.net)}</Text>
          <Text style={styles.bigNetLabel}>{t('Neto si trabajas lo planificado')}</Text>
          <Divider style={styles.innerDivider} />
          <Row label="Trabajado hasta ahora" value={`${hrs(forecast.worked.hours.total)} · ${eur(forecast.worked.net)}`} muted />
          <Row label={forecast.plannedCount === 1 ? t('Planificado (1 turno)') : t('Planificado ({n} turnos)', { n: forecast.plannedCount })}
            value={`${hrs(forecast.plannedHours)} · ${eur(forecast.forecast.net - forecast.worked.net)}`} muted />
          <Row label="Bruto previsto" value={eur(forecast.forecast.gross)} />
          <Row label="Horas previstas" value={hrs(forecast.forecast.hours.total)} strong />
        </View>
      )}

      <View style={styles.card} testID="month-payroll">
        <Text style={styles.cardTitle} accessibilityRole="header">{t('Nómina estimada')}</Text>
        <Text style={styles.bigNet}>{eur(m.net)}</Text>
        <Text style={styles.bigNetLabel}>{t('Neto estimado del mes')}</Text>
        <Divider style={styles.innerDivider} />
        <Row label="Horas normales" value={hrs(m.hours.normal)} muted />
        <Row label="Horas nocturnas" value={hrs(m.hours.night)} muted />
        <Row label="Horas festivas" value={hrs(m.hours.holiday)} muted />
        {m.hours.overtime > 0 && <Row label="Horas extra" value={hrs(m.hours.overtime)} muted />}
        <Row label="Horas totales" value={hrs(m.hours.total)} />
        <Divider style={styles.innerDivider} />
        <Row label="Salario base" value={eur(m.pay.base)} />
        <Row label="Plus nocturnidad" value={eur(m.pay.night)} />
        <Row label="Plus festivos" value={eur(m.pay.holiday)} />
        {m.pay.overtime > 0 && <Row label="Plus horas extra" value={eur(m.pay.overtime)} />}
        {m.extras > 0 && <Row label="Conceptos extra" value={eur(m.extras)} />}
        {m.extraPay > 0 && <Row label="Pagas extra" value={eur(m.extraPay)} />}
        <Row label="Bruto" value={eur(m.gross)} strong />
        <Divider style={styles.innerDivider} />
        <Row label="IRPF" value={eur(m.deductions.irpf)} negative />
        <Row label="Seguridad Social" value={eur(m.deductions.ss)} negative />
        {m.deductions.other > 0 && <Row label="Otras deducciones" value={eur(m.deductions.other)} negative />}
        {m.nonTaxable > 0 && <Row label="Otros conceptos (no tributan)" value={eur(m.nonTaxable)} />}
        <Divider style={styles.innerDivider} />
        <Row label="Neto estimado" value={eur(m.net)} strong />

        {jobFilter === ALL && month.byJob.length > 1 && (
          <>
            <Divider style={styles.innerDivider} />
            {month.byJob.map(r => (
              <Row key={r.job?.id || 'none'} muted
                label={`${r.job?.name || t('Sin perfil')} · ${hrs(r.hours.total)}`}
                value={t('{n} neto', { n: eur(r.net) })} />
            ))}
          </>
        )}
        {jobs.length === 0 && (
          <Text style={styles.hint}>{t('Crea un perfil en la pestaña Perfil para calcular importes.')}</Text>
        )}
        {jobs.length > 0 && (
          <Button compact mode="contained-tonal" icon="calculator-variant-outline" style={styles.simBtn}
            onPress={() => setSimOpen(true)} accessibilityLabel={t('Simular cambios en la nómina')}>
            {t('Simular: ¿y si…?')}
          </Button>
        )}
      </View>

      <WorkLimitsCard
        entries={filtered}
        planned={jobFilter === ALL ? planned : planned.filter(e => jobForShift(e, jobs)?.id === jobFilter)}
        monthStart={monthStart}
        monthEnd={addMonths(monthStart, 1)}
      />

      {bank.length > 0 && (
        <View style={styles.card} testID="hours-bank">
          <Text style={styles.cardTitle} accessibilityRole="header">{t('Jornada y bolsa de horas')}</Text>
          {bank.map((b, i) => (
            <View key={b.job.id} style={i > 0 && styles.slipSeparator}>
              {bank.length > 1 && <Text style={styles.slipJob}>{b.job.name} · {t('{n}/semana', { n: hrs(b.job.contractHours) })}</Text>}
              <Row label="Trabajadas / de contrato" value={`${hrs(b.month.worked)} / ${hrs(b.month.expected)}`} muted />
              <Row label={diffText(b.month.diff)} value={signed(b.month.diff)} />
              <Row label={t('Bolsa de horas {year}', { year: monthStart.getFullYear() })} value={signed(b.year.diff)} strong />
            </View>
          ))}
          <Text style={styles.hint}>
            {t('Tu jornada se reparte de lunes a viernes; no cuentan festivos, vacaciones, bajas ni días libres. La bolsa suma la diferencia desde tu primer turno del año.')}
          </Text>
        </View>
      )}

      <View style={styles.card} testID="month-payslip">
        <Text style={styles.cardTitle} accessibilityRole="header">{t('Nómina real')}</Text>
        <Text style={styles.hintTop}>{t('Apunta lo que te pagaron este mes para compararlo con la estimación.')}</Text>
        {slipRows.map((r, i) => {
          const c = r.comparison
          return (
            <View key={r.id} style={i > 0 && styles.slipSeparator}>
              {showJobNames && <Text style={styles.slipJob}>{r.job?.name || t('Sin perfil')}</Text>}
              <Row label="Neto estimado" value={eur(r.estimated.net)} muted />
              {r.real && <Row label="Neto cobrado" value={eur(r.real.net)} strong />}
              {r.real?.gross != null && <Row label="Bruto estimado / cobrado" value={`${eur(r.estimated.gross)} / ${eur(r.real.gross)}`} muted />}
              {c && (
                <View style={styles.slipStatus}>
                  <MaterialCommunityIcons size={18} color={statusColor(c.status)}
                    name={c.status === 'match' ? 'check-circle-outline' : 'alert-circle-outline'} />
                  <Text style={[styles.slipStatusText, { color: statusColor(c.status) }]} testID="payslip-status">
                    {c.status === 'match'
                      ? t('Coincide con lo estimado')
                      : t(c.status === 'less' ? 'Has cobrado {n} menos de lo estimado' : 'Has cobrado {n} más de lo estimado', { n: eur(Math.abs(c.net.diff)) })}
                  </Text>
                </View>
              )}
              {c?.cause && (
                <Text style={styles.hint}>
                  {c.cause === 'deductions'
                    ? t('El bruto coincide: la diferencia está en las deducciones. Revisa el IRPF y la Seguridad Social en Perfil.')
                    : t('El bruto no coincide: revisa las horas, los pluses y los conceptos extra del perfil.')}
                </Text>
              )}
              {c && c.status !== 'match' && !c.cause && (
                <Text style={styles.hint}>{t('Apunta también el bruto de la nómina para saber de dónde viene la diferencia.')}</Text>
              )}
              {r.real?.irpf != null && calcIrpf[r.id] && (() => {
                const auto = calcIrpf[r.id]
                const w = compareWithholding(r.real.irpf, auto.rate, auto.annualGross)
                return (
                  <View testID="irpf-compare">
                    <Row label="IRPF de la nómina / calculado" value={`${dec(r.real.irpf)} % / ${dec(auto.rate)} %`} muted />
                    <Text style={[styles.hint, w.status !== 'ok' && { color: w.status === 'low' ? theme.colors.error : theme.colors.primary }]}>
                      {w.status === 'ok'
                        ? t('Tu retención de IRPF está bien para tu situación.')
                        : w.status === 'low'
                          ? t('Te retienen menos de lo que te toca: en la declaración de la renta probablemente tengas que pagar (unos {n} al año).', { n: eur(w.yearly) })
                          : t('Te retienen más de lo que te toca: en la declaración de la renta probablemente te devuelvan (unos {n} al año).', { n: eur(w.yearly) })}
                    </Text>
                  </View>
                )
              })()}
              <Button compact mode="text" icon={r.real ? 'pencil-outline' : 'plus'} style={styles.goalBtn}
                accessibilityLabel={r.real ? t('Editar nómina real') : t('Apuntar lo cobrado')}
                onPress={() => openSlip(r)}>
                {r.real ? t('Editar') : t('Apuntar lo cobrado')}
              </Button>
            </View>
          )
        })}
      </View>

      <View style={styles.exportRow}>
        <Button mode="contained-tonal" icon="file-pdf-box" style={[styles.exportBtn, styles.exportHalf, styles.exportGap]}
          onPress={exportPdf}>
          {t('PDF del mes')}
        </Button>
        <Button mode="outlined" icon="file-delimited" style={[styles.exportBtn, styles.exportHalf]}
          onPress={() => exportCsv(monthEntries, 'mes', monthStart)}>
          {t('CSV del mes')}
        </Button>
      </View>


      {/* Año */}
      <Text style={styles.section} accessibilityRole="header"
        onLayout={e => { sections.current.year = e.nativeEvent.layout.y }}>{t('Año')}</Text>
      <HoursBarChart
        testID="year-chart"
        title={t('Horas por mes · {year}', { year })}
        bars={yearData.months}
        onPrev={() => setYear(v => v - 1)}
        onNext={() => setYear(v => v + 1)}
        color={barColor}
      />
      <HoursBarChart
        testID="year-net-chart"
        title={t('Neto por mes · {year}', { year })}
        bars={yearData.months}
        valueKey="net"
        format={n => isMoneyHidden() ? '' : (n >= 1000 ? `${dec(n / 1000, 1)}k` : String(Math.round(n)))}
        onPrev={() => setYear(v => v - 1)}
        onNext={() => setYear(v => v + 1)}
        color={barColor}
      />
      <PayCompositionChart
        testID="year-composition"
        title={t('De dónde sale tu bruto · {year}', { year })}
        composition={grossComposition(y)}
        money={eur}
        labels={{
          plusShare: t('del bruto viene de los pluses (nocturnidad, festivos y horas extra)'),
          base: t('Salario base'), night: t('Plus nocturnidad'), holiday: t('Plus festivos'),
          overtime: t('Horas extra'), extras: t('Conceptos extra'), extraPay: t('Pagas extra')
        }}
      />
      <View style={styles.card} testID="year-totals">
        <Row label="Horas" value={hrs(y.hours.total)} />
        <Row label="Nocturnas / festivas" value={`${hrs(y.hours.night)} / ${hrs(y.hours.holiday)}`} muted />
        {y.hours.overtime > 0 && <Row label="Horas extra" value={hrs(y.hours.overtime)} muted />}
        {y.extraPay > 0 && <Row label="Pagas extra incluidas" value={eur(y.extraPay)} muted />}
        <Row label="Bruto" value={eur(y.gross)} />
        <Row label="IRPF retenido" value={eur(y.deductions.irpf)} negative />
        <Row label="Seguridad Social" value={eur(y.deductions.ss)} negative />
        {y.deductions.other > 0 && <Row label="Otras deducciones" value={eur(y.deductions.other)} negative />}
        {y.nonTaxable > 0 && <Row label="Otros conceptos (no tributan)" value={eur(y.nonTaxable)} />}
        <Row label="Neto estimado" value={eur(y.net)} strong />
        {yearSlips.months > 0 && (
          <>
            <Divider style={styles.innerDivider} />
            <Row label={yearSlips.months === 1 ? t('Cobrado según nóminas (1 mes)') : t('Cobrado según nóminas ({n} meses)', { n: yearSlips.months })} value={eur(yearSlips.real)} />
            <Row label="Estimado en esos meses" value={eur(yearSlips.estimated)} muted />
            <Row label="Diferencia" strong
              value={`${yearSlips.diff > 0 ? '+' : yearSlips.diff < 0 ? '−' : ''}${eur(Math.abs(yearSlips.diff))}`} />
          </>
        )}
      </View>

      <StatsCard stats={stats} year={year} />

      <Button mode="outlined" icon="file-delimited" style={styles.exportBtn}
        onPress={() => exportCsv(filtered, 'año', new Date(year, 0, 1))}>
        {t('Exportar CSV del año')}
      </Button>
    </ScrollView>
    <PayrollSimulator visible={simOpen} onDismiss={() => setSimOpen(false)}
      entries={entriesBetween(entries, monthStart, addMonths(monthStart, 1))} jobs={jobs} holidays={holidays}
      monthStart={monthStart} jobId={onlyJob} />
    <Portal>
      <Dialog visible={!!goalForm} onDismiss={() => setGoalForm(null)}>
        <Dialog.Title>{t('Objetivo mensual')}</Dialog.Title>
        <Dialog.Content>
          <SegmentedButtons
            value={goalForm?.type || 'hours'}
            onValueChange={type => setGoalForm(g => ({ ...g, type }))}
            buttons={[{ value: 'hours', label: t('Horas') }, { value: 'net', label: t('Neto (€)') }]}
            style={styles.segmented}
          />
          <TextInput
            mode="outlined"
            label={goalForm?.type === 'net' ? t('Neto al mes (€)') : t('Horas al mes')}
            accessibilityLabel={t('Valor del objetivo')}
            keyboardType="numeric"
            value={goalForm?.value || ''}
            onChangeText={t => setGoalForm(g => ({ ...g, value: t.replace(',', '.').replace(/[^0-9.]/g, '') }))}
          />
        </Dialog.Content>
        <Dialog.Actions>
          {!!settings.monthlyGoal && (
            <Button onPress={() => { setMonthlyGoal(null); setGoalForm(null) }}>{t('Quitar')}</Button>
          )}
          <Button onPress={() => setGoalForm(null)}>{t('Cancelar')}</Button>
          <Button onPress={() => {
            const value = parseFloat(goalForm.value)
            setMonthlyGoal(value > 0 ? { type: goalForm.type, value } : null)
            setGoalForm(null)
          }}>{t('Guardar')}</Button>
        </Dialog.Actions>
      </Dialog>
      <Dialog visible={!!slipForm} onDismiss={() => setSlipForm(null)}>
        <Dialog.Title>{t('Nómina de {month}', { month: fmt(monthStart, 'LLLL') })}</Dialog.Title>
        <Dialog.Content>
          {!!slipForm?.name && showJobNames && <Text style={styles.slipJob}>{slipForm.name}</Text>}
          <TextInput
            mode="outlined"
            label={t('Neto cobrado (€)')}
            accessibilityLabel={t('Neto cobrado')}
            keyboardType="decimal-pad"
            value={slipForm?.net || ''}
            onChangeText={t => setSlipForm(f => ({ ...f, net: t.replace(/[^0-9.,]/g, '') }))}
            style={styles.slipInput}
          />
          <TextInput
            mode="outlined"
            label={t('Bruto de la nómina (€, opcional)')}
            accessibilityLabel={t('Bruto de la nómina')}
            keyboardType="decimal-pad"
            value={slipForm?.gross || ''}
            onChangeText={t => setSlipForm(f => ({ ...f, gross: t.replace(/[^0-9.,]/g, '') }))}
          />
          <TextInput
            mode="outlined"
            label={t('IRPF de la nómina (%, opcional)')}
            accessibilityLabel={t('Porcentaje de IRPF de la nómina')}
            keyboardType="decimal-pad"
            value={slipForm?.irpf || ''}
            onChangeText={t => setSlipForm(f => ({ ...f, irpf: t.replace(/[^0-9.,]/g, '') }))}
            style={styles.slipInputTop}
          />
          <Text style={styles.hint}>{t('El neto es lo que te ingresaron; el bruto aparece en la nómina como «Total devengado». El % de IRPF viene junto a la retención.')}</Text>
        </Dialog.Content>
        <Dialog.Actions>
          {slipForm?.exists && (
            <Button textColor={theme.colors.error} onPress={() => {
              savePayslip(monthKey, slipForm.id, null)
              setSlipForm(null)
            }}>{t('Quitar')}</Button>
          )}
          <Button onPress={() => setSlipForm(null)}>{t('Cancelar')}</Button>
          <Button disabled={parseAmount(slipForm?.net) === null} onPress={saveSlip}>{t('Guardar')}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
    <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={3000}>{snack}</Snackbar>
    </View>
  )
}

const useStyles = makeStyles(t => ({
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  screen:       { flex: 1, backgroundColor: t.colors.background },
  container:    { padding: 16, paddingBottom: 32 },
  section:      { fontFamily: font.semibold, fontSize: 13, color: t.colors.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 12, marginBottom: 8 },
  chips:        { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 4 },
  chip:         { marginRight: 8, marginBottom: 8 },
  card:         { ...cardStyle(t), padding: 16, marginBottom: 12 },
  cardTitle:    { fontFamily: font.semibold, fontSize: 15, color: t.colors.onSurface, marginBottom: 6 },
  bigNet:       { fontFamily: font.bold, fontSize: 32, color: t.colors.primary, fontVariant: ['tabular-nums'] },
  bigNetLabel:  { fontFamily: font.regular, fontSize: 13, color: t.colors.muted, marginBottom: 4 },
  kpis:         { flexDirection: 'row' },
  kpi:          { flex: 1 },
  kpiValue:     { fontFamily: font.bold, fontSize: 17, color: t.colors.onSurface, fontVariant: ['tabular-nums'] },
  kpiAccent:    { color: t.colors.primary },
  kpiLabel:     { fontFamily: font.regular, fontSize: 12, color: t.colors.muted, marginTop: 2 },
  row:          { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  rowLabel:     { fontFamily: font.regular, color: t.colors.onSurfaceVariant, flexShrink: 1, marginRight: 8 },
  rowValue:     { fontFamily: font.medium, color: t.colors.onSurface, fontVariant: ['tabular-nums'] },
  strong:       { fontFamily: font.bold, color: t.colors.onSurface },
  negative:     { color: t.colors.error },
  muted:        { color: t.colors.muted, fontSize: 13 },
  innerDivider: { marginVertical: 8 },
  exportBtn:    { marginBottom: 12, borderRadius: 14 },
  exportRow:    { flexDirection: 'row', justifyContent: 'space-between' },
  exportHalf:   { flex: 1, flexBasis: 0 },
  exportGap:    { marginRight: 8 },
  hintTop:      { fontFamily: font.regular, color: t.colors.muted, fontSize: 13, marginBottom: 6 },
  slipSeparator:{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.outlineVariant, marginTop: 6, paddingTop: 8 },
  slipJob:      { fontFamily: font.semibold, color: t.colors.onSurface, marginBottom: 4 },
  slipStatus:   { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  slipStatusText: { fontFamily: font.semibold, marginLeft: 6, flexShrink: 1 },
  slipInput:    { marginBottom: 8 },
  slipInputTop: { marginTop: 8 },
  hint:         { fontFamily: font.regular, marginTop: 8, color: t.colors.muted, fontSize: 13 },
  progress:     { height: 8, borderRadius: 4, marginTop: 10, overflow: 'hidden' },
  progressBar:  { height: 8, backgroundColor: t.colors.track },
  goalBtn:      { alignSelf: 'flex-end' },
  simBtn:       { alignSelf: 'flex-start', marginTop: 10, borderRadius: 12 },
  segmented:    { marginBottom: 12 }
}))
