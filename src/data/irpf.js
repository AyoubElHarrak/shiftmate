// src/data/irpf.js
//
// Tablas para estimar la retención de IRPF de la nómina con el método de
// Hacienda (art. 80–89 del Reglamento del IRPF). Una entrada por año: cada
// enero se añade la del año nuevo (si no hay, se usa la más reciente y la
// app avisa de que son cifras de otro año).
//
// Estado de las cifras (`review`):
//   - Escala, mínimos, reducción por rendimientos del trabajo, 2.000 € de
//     gastos y límite de 33.007,20 € de la vivienda: comprobadas con el
//     documento de la Agencia Tributaria «Las retenciones e ingresos a cuenta
//     del IRPF sobre los rendimientos del trabajo en el ejercicio 2026».
//     Hacienda confirma que en 2026 no cambian respecto a 2025.
//   - Límites para no retener (art. 81 RIRPF, según RD 142/2024), tipo
//     mínimo del 2 % para contratos de menos de un año y reducción de 600 €
//     por más de dos descendientes: comprobados el 28-11-2026 con el
//     «Algoritmo de cálculo del tipo de retención. Ejercicio 2026 (a partir
//     de 10 de septiembre)» de la AEAT. La versión de septiembre solo añade
//     la isla de La Palma al régimen de Ceuta y Melilla (RDL 23/2026), que
//     la app no calcula.
//   - La deducción de la Ley 5/2025 para sueldos cercanos al SMI no se aplica
//     a la retención (lo dice Hacienda): solo en la declaración.
//
// País Vasco y Navarra tienen sus propias tablas (forales): no se calculan.

export const IRPF_TABLES = {
  2026: {
    year: 2026,
    source: 'https://sede.agenciatributaria.gob.es/static_files/Sede/Programas_ayuda/Retenciones/2026/Algoritmo%20Retenciones-2026_10sept.pdf',
    review: [],
    // Escala de retenciones (art. 85.1 RIRPF): hasta (€) → tipo (%)
    scale: [
      [12450, 19], [20200, 24], [35200, 30], [60000, 37], [300000, 45], [Infinity, 47]
    ],
    otherExpenses: 2000,               // otros gastos deducibles (art. 19.2.f LIRPF)
    disabledWorkerExpenses: { 33: 3500, 65: 7750 }, // trabajador activo con discapacidad
    // Reducción por obtención de rendimientos del trabajo (art. 20 LIRPF)
    workReduction: { full: 7302, from: 14852, mid: 17673.52, midAmount: 2364.34, to: 19747.5, slope1: 1.75, slope2: 1.14 },
    personal: { base: 5550, over65: 1150, over75: 1400 },
    descendants: [2400, 2700, 4000, 4500], // 1.º, 2.º, 3.º, 4.º y siguientes
    under3: 2800,
    ascendant: { over65: 1150, over75: 1400 },
    disability: { 33: 3000, 65: 9000, assistance: 3000 },
    // Límite por debajo del cual no se retiene (situación → hijos 0, 1, 2 o más)
    exclusion: { 1: [null, 17644, 18694], 2: [17197, 18130, 19262], 3: [15876, 16342, 16867] },
    capRate: 43, capUntil: 35200,       // la cuota no supera el 43 % de lo que pasa del límite
    mortgage: { points: 2, until: 33007.2 },
    tempMinRate: 2,                     // contratos de menos de un año
    manyChildrenReduction: 600,         // la base baja 600 € con más de dos descendientes (art. 83 RIRPF)
    // Seguridad Social del trabajador si el perfil no la tiene (contingencias
    // comunes 4,70 + desempleo 1,55/1,60 + FP 0,10 + MEI 0,15)
    defaultSS: { indefinido: 6.5, temporal: 6.55 }
  }
}

export const IRPF_YEARS = Object.keys(IRPF_TABLES).map(Number).sort((a, b) => a - b)

/** Tablas del año (o las más recientes que haya). */
export function irpfTables(year) {
  if (IRPF_TABLES[year]) return IRPF_TABLES[year]
  const prev = IRPF_YEARS.filter(y => y <= year)
  return IRPF_TABLES[prev.length ? prev[prev.length - 1] : IRPF_YEARS[0]]
}
