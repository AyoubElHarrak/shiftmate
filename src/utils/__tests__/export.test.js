import { generateCsv, csvField } from '../export'
import { buildShift } from '../shifts'

const hm = (hours, minutes = 0) => ({ hours, minutes })
const shift = (day, from, to, jobId) => ({ id: `${day}-${from}`, jobId, ...buildShift(day, hm(from), hm(to)) })

const jobs = [
  { id: 'h', name: 'Hospital; urgencias', hourlyRate: 10, extraNightRate: 2, extraHolidayRate: 5,
    irpfReduction: 10, earningsExtras: [{ description: 'x', amount: 100 }] },
  { id: 'b', name: 'Bar', hourlyRate: 9 }
]

const parse = csv => csv.replace(/^﻿/, '').trimEnd().split('\r\n').map(l => l.split(';'))

test('formato para Excel en español: BOM, «;», CRLF y coma decimal', () => {
  const csv = generateCsv([shift('2025-03-03', 8, 12, 'b')], jobs)
  expect(csv.startsWith('﻿')).toBe(true)
  expect(csv).toContain('\r\n')
  const [header, row] = parse(csv)
  expect(header[0]).toBe('Fecha')
  expect(row).toEqual(['03/03/2025', 'Bar', '08:00', '12:00', '4,00', '4,00', '0,00', '0,00', '36,00', '0,00', '0,00', '36,00', '0', ''])
})

test('fila por turno con desglose de horas e importes y su perfil', () => {
  const csv = generateCsv([
    shift('2025-04-30', 20, 4, 'h') // 30/04 20:00 → 01/05 04:00, festivo el 1 de mayo
  ], jobs, ['2025-05-01'])
  const rows = parse(csv)
  // nombre con «;» va entre comillas: al partir por ; se separa, así que
  // comprobamos sobre la línea completa
  const line = csv.split('\r\n')[1]
  expect(line).toBe('30/04/2025;"Hospital; urgencias";20:00;04:00;8,00;2,00;6,00;4,00;80,00;12,00;20,00;112,00;0;')
  expect(rows.length).toBeGreaterThan(2)
})

test('resumen: semana sin importes fijos, mes con ellos, total con varios perfiles', () => {
  const entries = [shift('2025-03-03', 8, 16, 'h'), shift('2025-03-04', 8, 12, 'b')]

  const week = generateCsv(entries, jobs, [], {})
  const weekLines = week.trimEnd().split('\r\n')
  const i = weekLines.findIndex(l => l.startsWith('Resumen;'))
  expect(weekLines.slice(i + 1)).toEqual([
    '"Hospital; urgencias";8,00;80,00;0,00;80,00;8,00;0,00;0,00;0,00;72,00;0,00;0,00;0,00',
    'Bar;4,00;36,00;0,00;36,00;0,00;0,00;0,00;0,00;36,00;0,00;0,00;0,00',
    'TOTAL;12,00;116,00;0,00;116,00;8,00;0,00;0,00;0,00;108,00;0,00;0,00;0,00'
  ])

  const month = generateCsv(entries, jobs, [], { includeMonthly: true })
  expect(month).toContain('"Hospital; urgencias";8,00;80,00;100,00;180,00;18,00;0,00;0,00;0,00;162,00;0,00;0,00')
})

test('turnos ordenados por fecha', () => {
  const csv = generateCsv([shift('2025-03-05', 8, 9, 'b'), shift('2025-03-03', 8, 9, 'b')], jobs)
  const rows = parse(csv)
  expect(rows[1][0]).toBe('03/03/2025')
  expect(rows[2][0]).toBe('05/03/2025')
})

test('csvField escapa comillas y evita fórmulas', () => {
  expect(csvField('a "b"')).toBe('"a ""b"""')
  expect(csvField('a;"b"')).toBe('"a;""b"""')
  expect(csvField('=SUMA(A1)')).toBe("'=SUMA(A1)")
  expect(csvField('-5')).toBe("'-5")
  expect(csvField(null)).toBe('')
})

test('sin turnos: solo cabeceras', () => {
  const lines = generateCsv([], jobs).trimEnd().split('\r\n')
  expect(lines[0].startsWith('﻿Fecha')).toBe(true)
  expect(lines).toContain('')
})

test('nota del turno en la última columna, escapada', () => {
  const csv = generateCsv([{ ...shift('2025-03-03', 8, 12, 'b'), note: 'Cubrí a Ana; salí tarde' }], jobs)
  expect(csv.split('\r\n')[1].endsWith(';0;"Cubrí a Ana; salí tarde"')).toBe(true)
})

test('descanso: columna en minutos y horas/importes ya descontados', () => {
  const csv = generateCsv([{ ...shift('2025-03-03', 8, 16, 'b'), breakMinutes: 30 }], jobs)
  expect(csv.split('\r\n')[1]).toBe('03/03/2025;Bar;08:00;16:00;7,50;7,50;0,00;0,00;67,50;0,00;0,00;67,50;30;')
})

test('CSV del año: turnos del año y resumen mes a mes con total', () => {
  const { generateYearCsv } = require('../export')
  const entries = [
    shift('2025-01-10', 8, 16, 'h'),
    shift('2025-03-03', 8, 16, 'h'),
    shift('2025-03-04', 8, 12, 'b'),
    shift('2024-12-31', 8, 16, 'h') // otro año: fuera
  ]
  const lines = generateYearCsv(entries, jobs, [], 2025).replace(/^﻿/, '').trimEnd().split('\r\n')
  const blank = lines.indexOf('')
  expect(blank).toBe(4) // cabecera + 3 turnos de 2025
  expect(lines[1].startsWith('10/01/2025;')).toBe(true)
  expect(lines[blank + 1].startsWith('Mes;Horas;')).toBe(true)
  const months = lines.slice(blank + 2).map(l => l.split(';'))
  expect(months).toHaveLength(13)
  // Enero: 8 h Hospital → 80 + 100 extra = 180 bruto, IRPF 10 %
  expect(months[0]).toEqual(['Enero', '8,00', '0,00', '180,00', '18,00', '0,00', '0,00', '0,00', '162,00'])
  expect(months[1][1]).toBe('0,00')
  // Marzo: Hospital 180 + Bar 36
  expect(months[2].slice(0, 4)).toEqual(['Marzo', '12,00', '0,00', '216,00'])
  expect(months[12].slice(0, 4)).toEqual(['TOTAL', '20,00', '0,00', '396,00'])
  expect(months[12][8]).toBe('360,00')
})
